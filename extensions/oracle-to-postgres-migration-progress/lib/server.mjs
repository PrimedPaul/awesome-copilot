import { randomBytes } from "node:crypto";
import { createServer } from "node:http";
import { createProgressReader } from "./state.mjs";
import { renderHtml } from "./renderer.mjs";

export async function createInstanceServer(root) {
    const token = randomBytes(24).toString("hex");
    const base = `/${token}`;
    const reader = createProgressReader(root);
    const server = createServer(async (req, res) => {
        const headers = {
            "Cache-Control": "no-store",
            "X-Content-Type-Options": "nosniff",
            "Referrer-Policy": "no-referrer",
            "Content-Security-Policy": "default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; connect-src 'self'; base-uri 'none'; form-action 'none'",
        };
        let url;
        try {
            url = new URL(req.url, "http://127.0.0.1");
        } catch (error) {
            if (error.code !== "ERR_INVALID_URL") throw error;
            res.writeHead(400, headers).end("Invalid request URL.");
            return;
        }
        if (req.method !== "GET") {
            res.writeHead(405, headers).end("Method not allowed.");
            return;
        }
        if (url.pathname === `${base}/`) {
            res.writeHead(200, { ...headers, "Content-Type": "text/html; charset=utf-8" });
            res.end(renderHtml(base));
            return;
        }
        if (url.pathname === `${base}/state`) {
            const result = await reader.refresh();
            res.writeHead(200, { ...headers, "Content-Type": "application/json; charset=utf-8" });
            res.end(JSON.stringify(result));
            return;
        }
        if (url.pathname === `${base}/report`) {
            try {
                const content = await reader.readReport(url.searchParams.get("path"));
                res.writeHead(200, { ...headers, "Content-Type": "text/plain; charset=utf-8" });
                res.end(content);
            } catch (error) {
                const code = error.code === "ENOENT" ? 404 : error.code === "INVALID_REPORT" ? 403 : 500;
                res.writeHead(code, { ...headers, "Content-Type": "text/plain; charset=utf-8" });
                res.end(`Unable to open the report${error.code ? ` (${error.code})` : ""}.`);
            }
            return;
        }
        res.writeHead(404, headers).end("Not found.");
    });
    await new Promise((resolve, reject) => {
        server.once("error", reject);
        server.listen(0, "127.0.0.1", resolve);
    });
    return {
        reader,
        server,
        url: `http://127.0.0.1:${server.address().port}${base}/`,
        close: () => new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve())),
    };
}
