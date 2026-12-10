async function exportIndexedDB() {
  try {
    const databases = await indexedDB.databases();
    
    if (databases.length === 0) {
      console.log('no IndexedDB databases found');
      return;
    }
    
    const exportData = {};
    let exportedDbCount = 0;
    for (const dbInfo of databases) {
      const dbName = dbInfo.name;
      console.log(`exporting database: ${dbName}`);
      
      const db = await openDatabase(dbName);
      const dbData = {
        version: db.version,
        objectStores: {}
      };
      
      const objectStoreNames = Array.from(db.objectStoreNames);
      if (objectStoreNames.length === 0) {
        console.log(`skipping database ${dbName} - no object stores`);
        db.close();
        continue;
      }
      
      const transaction = db.transaction(objectStoreNames, 'readonly');
      for (const storeName of objectStoreNames) {
        const store = transaction.objectStore(storeName);
        const storeInfo = {
          keyPath: store.keyPath,
          autoIncrement: store.autoIncrement,
          indexNames: Array.from(store.indexNames),
          data: []
        };
        
        const dataWithKeys = await getAllWithKeysFromStore(store);
        storeInfo.data = dataWithKeys;
        
        const indexes = {};
        for (const indexName of store.indexNames) {
          const index = store.index(indexName);
          indexes[indexName] = {
            keyPath: index.keyPath,
            unique: index.unique,
            multiEntry: index.multiEntry
          };
        }
        storeInfo.indexes = indexes;
        
        dbData.objectStores[storeName] = storeInfo;
        console.log(`exported ${dataWithKeys.length} items from ${dbName}.${storeName}`);
      }
      
      exportData[dbName] = dbData;
      exportedDbCount++;
      db.close();
    }
    
    console.log(`export summary: ${exportedDbCount} databases exported`);
    
    if (exportedDbCount === 0) {
      console.log('no databases with data found to export');
      return;
    }
    
    const jsonString = JSON.stringify(exportData, null, 2);
    console.log('IndexedDB export completed successfully');
    console.log('uploading...');
    const jsonBody = JSON.stringify(exportData, null, 2)
    console.log('json body length:', jsonBody.length);
    
    const response = await fetch(`/api/savejson`, {
      method: 'POST',
      headers: {
        'Content-Type': 'text/plain'
      },
      body: `${jsonBody}`
    });
    
    if (!response.ok) {
      throw new Error(`request failed: ${response.status} ${response.statusText}`);
    }
    
    const result = await response.json();
    console.log('api response:', result);
    
    if (result.success) {
      var resulturl = result.url
      let actualresulturl = resulturl.toString().replace(window.location.origin, "")
      console.log('export uploaded successfully');
      console.log('url:', actualresulturl);
      console.log('file:', result.filename);
      return actualresulturl
    } else {
      throw new Error(`api returned error: ${result.message}`);
    }
    
  } catch (error) {
    console.error('error exporting IndexedDB:', error);
  }
}   
function openDatabase(dbName) {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(dbName);
    
    request.onerror = () => reject(request.error);
    request.onsuccess = () => resolve(request.result);
    
    request.onupgradeneeded = () => {
      resolve(request.result);
    };
  });
}

function getAllFromStore(store) {
  return new Promise((resolve, reject) => {
    const request = store.getAll();
    
    request.onerror = () => reject(request.error);
    request.onsuccess = () => resolve(request.result);
  });
}

function getAllWithKeysFromStore(store) {
  return new Promise((resolve, reject) => {
    const data = [];
    const request = store.openCursor();
    
    request.onerror = () => reject(request.error);
    request.onsuccess = (event) => {
      const cursor = event.target.result;
      if (cursor) {
        data.push({
          key: cursor.key,
          value: cursor.value
        });
        cursor.continue();
      } else {
        resolve(data);
      }
    };
  });
}