async function importIndexedDB(filelocation) {
  try {
    const url = filelocation;
    
    if (!url) {
      console.log('No URL provided');
      return;
    }
    
    console.log(`Fetching data from: ${url}`);
    
    let response;
    try {
      response = await fetch(url);
      
      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }
    } catch (error) {
      console.error('Failed to fetch from URL:', error);
      return;
    }
    
    const fileContent = await response.text();
    let importData;
    
    try {
      importData = JSON.parse(fileContent);
    } catch (error) {
      console.error('Invalid JSON from URL:', error);
      return;
    }
    
    if (!isValidIndexedDBExport(importData)) {
      console.error('Invalid IndexedDB export format');
      return;
    }

    // if its valid it starts right here
    
    for (const [dbName, dbData] of Object.entries(importData)) {
      if (dbName === 'firebaseLocalStorageDb') {
        console.log(`skipping firebaseLocalStorageDb`);
        continue;
      }
      if (dbName === '/idbfs') {
        console.log(`skipping /idbfs`);
        continue;
      }
      console.log(`Importing database: ${dbName}`);
      
      await deleteDatabase(dbName);
      await createDatabase(dbName, dbData);
    }
    alert("loaded all data successfully!")
    console.log('IndexedDB import completed successfully');
    window.location.reload()
  } catch (error) {
    console.error('Error importing IndexedDB:', error);
  }
}

function isValidIndexedDBExport(data) {
  if (typeof data !== 'object' || data === null) {
    return false;
  }
  
  for (const [dbName, dbData] of Object.entries(data)) {
    if (!dbData.version || !dbData.objectStores) {
      return false;
    }
    
    if (typeof dbData.objectStores !== 'object') {
      return false;
    }
    
    for (const [storeName, storeData] of Object.entries(dbData.objectStores)) {
      if (!Array.isArray(storeData.data)) {
        return false;
      }
    }
  }
  
  return true;
}

function deleteDatabase(dbName) {
  return new Promise((resolve, reject) => {
    const deleteRequest = indexedDB.deleteDatabase(dbName);
    
    deleteRequest.onerror = () => reject(deleteRequest.error);
    deleteRequest.onsuccess = () => resolve();
    deleteRequest.onblocked = () => {
      console.warn(`database ${dbName} deletion blocked. close all tabs using this database.`);
      resolve();
    };
  });
}

function createDatabase(dbName, dbData) {
  return new Promise((resolve, reject) => {
    const openRequest = indexedDB.open(dbName, dbData.version);
    
    openRequest.onerror = () => reject(openRequest.error);
    
    openRequest.onsuccess = async () => {
      const db = openRequest.result;
      
      try {
        for (const [storeName, storeData] of Object.entries(dbData.objectStores)) {
          if (storeData.data.length > 0) {
            await importDataToStore(db, storeName, storeData.data);
          }
        }
        
        db.close();
        resolve();
      } catch (error) {
        db.close();
        reject(error);
      }
    };
    
    openRequest.onupgradeneeded = () => {
      const db = openRequest.result;
      
      for (const [storeName, storeData] of Object.entries(dbData.objectStores)) {
        const storeOptions = {};
        
        if (storeData.keyPath) {
          storeOptions.keyPath = storeData.keyPath;
        }
        
        if (storeData.autoIncrement) {
          storeOptions.autoIncrement = storeData.autoIncrement;
        }
        
        const store = db.createObjectStore(storeName, storeOptions);
        
        if (storeData.indexes) {
          for (const [indexName, indexData] of Object.entries(storeData.indexes)) {
            const indexOptions = {
              unique: indexData.unique,
              multiEntry: indexData.multiEntry
            };
            
            store.createIndex(indexName, indexData.keyPath, indexOptions);
          }
        }
      }
    };
  });
}

function importDataToStore(db, storeName, data) {
  return new Promise((resolve, reject) => {
    const transaction = db.transaction([storeName], 'readwrite');
    const store = transaction.objectStore(storeName);
    
    let completed = 0;
    let hasError = false;
    
    if (data.length === 0) {
      resolve();
      return;
    }
    
    for (let i = 0; i < data.length; i++) {
      const item = data[i];
      let request;
      if (item.key !== undefined && item.value !== undefined) {
        if (store.keyPath) {
          request = store.put(item.value, item.key);
        } else {
          request = store.add(item.value, item.key);
        }
      } else {
        if (store.keyPath) {
          request = store.add(item);
        } else if (store.autoIncrement) {
          request = store.add(item);
        } else {
          request = store.add(item, i);
        }
      }
      
      request.onerror = () => {
        if (!hasError) {
          hasError = true;
          reject(request.error);
        }
      };
      
      request.onsuccess = () => {
        completed++;
        if (completed === data.length && !hasError) {
          resolve();
        }
      };
    }
  });
}