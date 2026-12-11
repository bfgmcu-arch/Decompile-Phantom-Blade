document.addEventListener('DOMContentLoaded', function() {
    applySavedTheme();
    applyTheme();
    applyMobileScreenSetting();
    (function() {
    let totalElements = 0;
    let loadedElements = 0;
    const observer = new MutationObserver(() => {
        const allElements = document.querySelectorAll('*');
        totalElements = allElements.length;
    });

    observer.observe(document, { childList: true, subtree: true });

    function checkLoadedElements() {
        const allElements = document.querySelectorAll('*');
        totalElements = allElements.length;
        loadedElements = 0;

        allElements.forEach(el => {
            if (isElementLoaded(el)) loadedElements++;
            document.getElementById("elementcounter").innerText = `${loadedElements}/${totalElements} loaded...`
        });

        const percent = totalElements > 0
            ? ((loadedElements / totalElements) * 100).toFixed(1)
            : 0;

        document.getElementById('loadingbar').style.width = `${percent}%`
        if (document.readyState !== 'complete') {
            requestAnimationFrame(checkLoadedElements);
        } else {
            observer.disconnect();
            document.getElementById('loadingbar').style.width = `100%`
            document.getElementById("elementcounter").innerText = "done!"
        }
    }
    function isElementLoaded(el) {
        if (el.tagName === 'IMG') return el.complete;
        if (el.tagName === 'SCRIPT') return el.readyState === 'complete' || el.readyState === 'loaded';
        if (el.tagName === 'LINK' && el.rel === 'stylesheet') return true;
        return true;
    }

    requestAnimationFrame(checkLoadedElements);
})();
    const loadingScreen = document.getElementById('loading-screen');
    const messageforyou = document.getElementById('messageforyou');
    const randomtextstuff = [
        "we are failing AP Research",
        "Abdullah stop, do your work",
        "Jake stop selling Santagrams or else",
        "Jake you're a dead man"
    ];
    if (loadingScreen) {
        messageforyou.innerText = randomtextstuff[Math.floor(Math.random() * randomtextstuff.length)];
        setTimeout(function() {
            document.getElementById('skiploading').style = null;
        }, 7000);
        document.body.classList.add('loading');
        window.addEventListener('load', function() {
            setTimeout(function() {
                loadingScreen.classList.add('fade-out');
                setTimeout(function() {
                    document.body.classList.remove('loading');
                }, 100);
            }, 100);
        });
    } else {
        alert("where the loading screen at (it's probably me just being dumb)")
    }
});
