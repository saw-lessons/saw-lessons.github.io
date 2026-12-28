/* read-worker.js: runs read.js beside the page, so the page doesn't freeze while a sheet is read */
importScripts('read-net.js', 'read.js'); let net = null;
onmessage = ({data: {gray, w, h}}) => { try { net ||= new SmithRead.Net(SmithNet); postMessage({done: SmithRead.sheet(net, gray, w, h, at => postMessage({at}))}); } catch (e) { postMessage({no: String(e?.message || e)}); } };
