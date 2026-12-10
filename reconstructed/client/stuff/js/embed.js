"use strict";

let destination = "";

try {
	destination = new URL(location.hash.slice(1)).toString();
} catch (err) {
	alert(`Bad # string or bad URL. Got error:\n${err}`);
	throw err;
}

(async function () {
	const element = document.getElementById("embedframe");

	let slowWarning = null;
	let settled = false;
	const done = () => {
		if (settled) return;
		settled = true;
		clearTimeout(slowWarning);
		lowtaperfade();
	};

	try {
		const frame = await FrogProxy.createFrame(element, { onUrlChange: done });
		element.addEventListener("load", done);
		slowWarning = setTimeout(highslipperybuzz, 7000);
		frame.go(destination);
	} catch (err) {
		clearTimeout(slowWarning);
		alert(`Encountered error:\n${err}`);
	}
})();
