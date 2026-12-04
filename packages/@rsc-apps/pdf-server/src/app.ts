import { getPort } from "@rsc-sage/env";
import { PdfCacher } from "@rsc-utils/cache-utils";
import { captureProcessExit } from "@rsc-utils/logger-utils";

captureProcessExit();
PdfCacher.startServer(getPort("Pdf"));

// node --experimental-modules --es-module-specifier-resolution=node app.js pdfPort="8082"
