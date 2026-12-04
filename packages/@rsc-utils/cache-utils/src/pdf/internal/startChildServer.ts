import { Logger } from "@rsc-utils/logger-utils";
import { PdfCacher } from "../PdfCacher.js";

/*
	This module is the child entry AppServer forks when PdfCacher.startServer(port, true) is called.
	The parent passes the port via APP_SERVER_PORT; handlers are closures and cannot cross process boundaries,
	so the child wires up its own and hosts the server in this process.
*/

const port = Number(process.env.APP_SERVER_PORT);
if (port) {
	PdfCacher.startServer(port);
}else {
	Logger.package("@rsc-utils/cache-utils").error(`startChildServer: APP_SERVER_PORT is required.`);
	process.exit(1);
}
