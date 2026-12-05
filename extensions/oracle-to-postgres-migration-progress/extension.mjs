import { resolve } from "node:path";
import { CanvasError, createCanvas, joinSession } from "@microsoft/copilot-sdk/extension";
import { createInstanceServer } from "./lib/server.mjs";

const instances = new Map();
let workingDirectory = process.cwd();

await joinSession({
    canvases: { definitions: [
        createCanvas({
            id: "oracle-to-postgres-migration-progress",
            displayName: "Oracle-to-PostgreSQL Migration Progress",
            description: "View solution and project migration progress, blockers, and reports.",
            inputSchema: {
                type: "object",
                additionalProperties: false,
                properties: {
                    migrationRoot: {
                        type: "string",
                        minLength: 1,
                        description: "Absolute path to the migration artifact root.",
                    },
                },
            },
            actions: [
                {
                    name: "refresh",
                    description: "Read the current progress file without changing it.",
                    handler: async (ctx) => {
                        const instance = instances.get(ctx.instanceId);
                        if (!instance) throw new CanvasError("not_open", "Open the migration progress canvas first.");
                        return instance.reader.refresh();
                    },
                },
            ],
            open: async (ctx) => {
                const root = resolve(ctx.input?.migrationRoot ?? resolve(workingDirectory, ".github", "oracle-to-postgres-migration"));
                let instance = instances.get(ctx.instanceId);
                if (instance && instance.reader.root !== root) {
                    await instance.close();
                    instances.delete(ctx.instanceId);
                    instance = null;
                }
                if (!instance) {
                    instance = await createInstanceServer(root);
                    instances.set(ctx.instanceId, instance);
                }
                return { title: "Migration progress", url: instance.url };
            },
            onClose: async (ctx) => {
                const instance = instances.get(ctx.instanceId);
                if (!instance) return;
                instances.delete(ctx.instanceId);
                await instance.close();
            },
        }),
    ] },
    hooks: { handlers: {
        onSessionStart: async (input) => {
            if (input.workingDirectory) workingDirectory = input.workingDirectory;
            return {
                additionalContext: "When starting or resuming an Oracle-to-PostgreSQL migration, open the oracle-to-postgres-migration-progress canvas with the migration artifact root if a canvas-opening tool is available. If unavailable, tell the user and continue without changing the migration gates.",
            };
        },
    } },
});
