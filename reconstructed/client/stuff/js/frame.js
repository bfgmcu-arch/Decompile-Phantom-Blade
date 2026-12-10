var ALIASES = []

var NEEDS_SANDBOX = []

var NOWGG = /^https?:\/\/now\.gg\/?$/;
var NOWGG_MIRROR = "https://nowgg.lol/hub";

var frame = null;
var searchBar = null;
var addressBar = null;
var pending = null;

function resolveAlias(url) {
	return ALIASES[url] || url;
}

function toAlias(url) {
	for (var key in ALIASES) if (ALIASES[key] === url) return key;
	return url;
}

function setLoading(active) {
	var bar = document.getElementById("loadingbar");
	if (!bar) return;
	if (active) {
		bar.style = "width: 10%; opacity: 1;";
	} else {
		bar.style = "width: 100%; opacity: 0;";
		setTimeout(function () {
			bar.style = "width: 0%; opacity: 0;";
		}, 600);
	}
}

function onUrlChange(url) {
	localStorage.setItem("decoded", url);
	if (addressBar) addressBar.value = toAlias(url);
	setLoading(false);
}

function loadNewPage(input) {
	if (searchBar) searchBar.blur();

	var url = resolveAlias((input || "").trim());

	if (NOWGG.test(url)) {
		alert("you are going to a broken site! redirecting you to " + NOWGG_MIRROR);
		url = NOWGG_MIRROR;
	} else {
		url = FrogProxy.normalize(url);
	}
	if (!url) return;

	var iframe = document.getElementById("iframeid");
	if (iframe && NEEDS_SANDBOX.indexOf(url) !== -1) {
		iframe.sandbox =
			"allow-scripts allow-pointer-lock allow-forms allow-same-origin allow-downloads";
	}

	if (searchBar) searchBar.value = toAlias(url);
	if (addressBar) addressBar.value = toAlias(url);

	setLoading(true);
	if (frame) frame.go(url);
	else pending = url;
}

function showFatal(err) {
	console.error(err);
	setLoading(false);
	if (addressBar) addressBar.value = "could not start - " + err.message;
}

async function setupFrame() {
	var iframe = document.getElementById("iframeid");
	if (!iframe) {
		console.error('Iframe with id "iframeid" does not exist');
		return;
	}

	frame = await FrogProxy.createFrame(iframe, { onUrlChange: onUrlChange });

	iframe.addEventListener("load", function () {
		setLoading(false);
	});

	var target = pending || sessionStorage.getItem("encodedUrl");
	pending = null;
	if (target) loadNewPage(target);
}

function goback() {
	if (frame) frame.back();
}
function forward() {
	if (frame) frame.forward();
}
function rotatetozone() {
	forward();
}
function fn_reload() {
	if (frame) frame.reload();
}
function reload() {
	fn_reload();
}
function back() {
	goback();
}

function home() {
	window.location.href = "/";
}

function fullscreen() {
	if (!document.fullscreenElement) document.documentElement.requestFullscreen();
	else if (document.exitFullscreen) document.exitFullscreen();
}

document.onfullscreenchange = function () {
	document.body.classList.toggle("fullscreen-active", !!document.fullscreenElement);
	var iframe = document.getElementById("iframeid");
	if (!iframe) return;
	iframe.style.height = document.fullscreenElement ? "100vh" : "calc(100vh - 47.5px)";
};

function erudaToggle() {
	var iframe = document.getElementById("iframeid");
	if (!iframe) return;
	var erudaWindow = iframe.contentWindow;
	var erudaDocument = iframe.contentDocument;
	if (!erudaWindow || !erudaDocument) return;
	if (erudaWindow.eruda && erudaWindow.eruda._isInit) {
		erudaWindow.eruda.destroy();
	} else {
		var script = erudaDocument.createElement("script");
		script.src = "https://cdn.jsdelivr.net/npm/eruda";
		script.onload = function () {
			if (!erudaWindow) return;
			erudaWindow.eruda.init();
			erudaWindow.eruda.show();
		};
		erudaDocument.head.appendChild(script);
	}
}

function hideBar() {
	var classesToHide = [
		"bar",
		"bar-left",
		"bar-right",
		"icon",
		"search",
		"search-icon",
		"navbtn",
	];
	classesToHide.forEach(function (className) {
		var elements = document.getElementsByClassName(className);
		for (var i = 0; i < elements.length; i++) elements[i].style.display = "none";
	});
	var iframe = document.getElementById("iframeid");
	if (!iframe) return;
	iframe.style.height = "100vh";
	iframe.style.margin = "0";
	iframe.style.padding = "0";
}

function cloak() {
	var inFrame;
	try {
		inFrame = window !== top;
	} catch (e) {
		inFrame = true;
	}
	if (inFrame || navigator.userAgent.includes("Firefox")) return;

	var popup = open("about:blank", "_blank");
	if (!popup || popup.closed) {
		alert("Please allow popups and redirects.");
		return;
	}
	var doc = popup.document;
	var iframe = doc.createElement("iframe");
	var style = iframe.style;
	var link = doc.createElement("link");
	doc.title = tabData.title || "Dashboard";
	link.rel = "icon";
	link.href = tabData.icon || "/img/favicon.ico";
	iframe.src = location.href;
	style.position = "fixed";
	style.top = style.bottom = style.left = style.right = 0;
	style.border = style.outline = "none";
	style.width = style.height = "100%";
	doc.head.appendChild(link);
	doc.body.appendChild(iframe);
	location.replace(
		localStorage.getItem(encodeURI("pLink")) || "https://www.google.com/"
	);
	var script = doc.createElement("script");
	script.textContent =
		"window.onbeforeunload = function (event) {" +
		"  const confirmationMessage = 'Leave Site?';" +
		"  (event || window.event).returnValue = confirmationMessage;" +
		"  return confirmationMessage;" +
		"};";
	doc.head.appendChild(script);
}

document.addEventListener("DOMContentLoaded", function () {
	addressBar = document.getElementById("teacher-setup-dialogs-container");
	searchBar = document.getElementById("teacher-setup-dialogs-container-searchbar");

	var target = sessionStorage.getItem("encodedUrl");
	if (searchBar) {
		if (target) searchBar.value = toAlias(target);

		searchBar.addEventListener("keydown", function (event) {
			if (event.key === "Enter") loadNewPage(searchBar.value);
		});
		searchBar.addEventListener("focus", function () {
			searchBar.select();
		});
	} else {
		console.error('Search bar with id "searchBar" does not exist');
	}
	if (addressBar && target) addressBar.value = toAlias(target);

	setLoading(true);
	setupFrame().catch(showFatal);
});
