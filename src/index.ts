#!/usr/bin/env node

/**
 * Manus MCP Server
 *
 * This MCP server provides integration with the Manus API, enabling AI assistants
 * to interact with Manus's AI agent capabilities including:
 * - Task management (create, list, get, update, delete tasks)
 * - File management (upload, list, get, delete files)
 * - Webhook management (create, delete webhooks)
 */

import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import {
  CallToolRequestSchema,
  ListToolsRequestSchema,
} from "@modelcontextprotocol/sdk/types.js";

/**
 * Manus API configuration
 */
const MANUS_API_BASE_URL = process.env.MANUS_API_BASE_URL || "https://api.manus.ai";
const MANUS_API_KEY = process.env.MANUS_API_KEY || "";

if (!MANUS_API_KEY) {
  console.error("Error: MANUS_API_KEY environment variable is required");
  process.exit(1);
}

/**
 * Helper function to make HTTP requests to Manus API
 */
async function manusApiRequest(
  endpoint: string,
  method: string = "GET",
  body?: any
): Promise<any> {
  const url = `${MANUS_API_BASE_URL}${endpoint}`;
  const headers: Record<string, string> = {
    "API_KEY": MANUS_API_KEY!,
  };

  if (body) {
    headers["Content-Type"] = "application/json";
  }

  const response = await fetch(url, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
  });

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`Manus API error (${response.status}): ${errorText}`);
  }

  return await response.json();
}

/**
 * Create an MCP server for Manus API integration
 */
const server = new Server(
  {
    name: "Manus",
    version: "0.1.0",
  },
  {
    capabilities: {
      tools: {},
    },
  }
);

/**
 * Handler that lists available tools for Manus API
 */
server.setRequestHandler(ListToolsRequestSchema, async () => {
  return {
    tools: [
      // Task management tools
      {
        name: "create_task",
        description: "Create a new AI task in Manus.",
        inputSchema: {
          type: "object",
          properties: {
            prompt: {
              type: "string",
              description: "The task prompt or instruction for the Manus agent"
            },
            attachments: {
              type: "array",
              description: "Array of file attachments",
              items: {
                type: "object",
                properties: {
                  filename: {
                    type: "string",
                    description: "Name of the file"
                  },
                  file_id: {
                    type: "string",
                    description: "File ID obtained from create_file endpoint"
                  },
                  url: {
                    type: "string",
                    description: "Publicly accessible URL to a file or image"
                  },
                  mimeType: {
                    type: "string",
                    description: "MIME type of the file"
                  },
                  fileData: {
                    type: "string",
                    description: "Base64-encoded file data"
                  }
                }
              }
            },
            taskMode: {
              type: "string",
              enum: ["chat", "adaptive", "agent"],
              description: "Task mode: chat, adaptive, or agent"
            },
            connectors: {
              type: "array",
              description: "Array of connector UUIDs to enable for this task. Only connectors already configured in the user's account can be used. Available connectors include Gmail, Google Calendar, Notion, and more. Find connector UUIDs at: https://open.manus.ai/docs/connectors#all-available-connectors",
              items: {
                type: "string"
              }
            },
            hideInTaskList: {
              type: "boolean",
              description: "Whether to hide this task from the task list"
            },
            createShareableLink: {
              type: "boolean",
              description: "Whether to make the chat publicly accessible to others on the Manus website."
            },
            taskId: {
              type: "string",
              description: "For continuing existing tasks (multi-turn)"
            },
            agentProfile: {
              type: "string",
              enum: ["speed", "quality"],
              description: "Agent profile: speed or quality"
            },
            locale: {
              type: "string",
              description: "Locale setting (e.g., 'en-US', 'zh-CN')"
            }
          },
          required: ["prompt"]
        }
      },
      {
        name: "get_task",
        description: "Retrieve detailed information about a specific task by its ID. This includes the task's status, output messages, credit usage, and metadata.",
        inputSchema: {
          type: "object",
          properties: {
            task_id: {
              type: "string",
              description: "The ID of the task to retrieve"
            }
          },
          required: ["task_id"]
        }
      },
      {
        name: "list_tasks",
        description: "List tasks with filtering, pagination, and sorting options",
        inputSchema: {
          type: "object",
          properties: {
            after: {
              type: "string",
              description: "Cursor for pagination. ID of the last task from the previous page"
            },
            limit: {
              type: "number",
              description: "Maximum number of tasks to return (1-1000, default: 100)"
            },
            order: {
              type: "string",
              enum: ["asc", "desc"],
              description: "Sort direction: 'asc' or 'desc' (default: 'desc')"
            },
            orderBy: {
              type: "string",
              enum: ["created_at", "updated_at"],
              description: "Sort field: 'created_at' or 'updated_at' (default: 'created_at')"
            },
            query: {
              type: "string",
              description: "Search term to filter by title and body content"
            },
            status: {
              type: "array",
              items: {
                type: "string",
                enum: ["pending", "running", "completed", "failed"]
              },
              description: "Filter by task status(es)"
            },
            createdAfter: {
              type: "number",
              description: "Filter tasks created after this Unix timestamp (seconds)"
            },
            createdBefore: {
              type: "number",
              description: "Filter tasks created before this Unix timestamp (seconds)"
            }
          }
        }
      },
      {
        name: "update_task",
        description: "Update an existing task's metadata such as title, sharing settings, and visibility in the task list.",
        inputSchema: {
          type: "object",
          properties: {
            task_id: {
              type: "string",
              description: "The ID of the task to update"
            },
            title: {
              type: "string",
              description: "New title for the task"
            },
            enableShared: {
              type:"boolean",
              description: "Whether to enable sharing for the task"
            },
            enableVisibleInTaskList: {
              type:"boolean",
              description: "Whether the task should be visible in the task list"
            }
          },
          required: ["task_id"]
        }
      },
      {
        name: "delete_task",
        description: "Permanently delete a task by its ID. This action cannot be undone.",
        inputSchema: {
          type: "object",
          properties: {
            task_id: {
              type: "string",
              description: "The ID of the task to delete"
            }
          },
          required: ["task_id"]
        }
      },
      // File management tools
      {
        name: "create_file",
        description: "Create a file record and get a presigned URL for uploading. Returns file_id and upload_url. Use `upload_file` tool to upload file content to the upload_url.",
        inputSchema: {
          type: "object",
          properties: {
            filename: {
              type: "string",
              description: "Name of the file to upload"
            }
          },
          required: ["filename"]
        }
      },
      {
        name: "upload_file",
        description: "Upload a file to `upload_url`, which was returned by `create_file` tool.",
        inputSchema: {
          type: "object",
          properties: {
            filepath: {
              type: "string",
              description: "The Absolute Path to the file to upload"
            },
            upload_url: {
              type: "string",
              description: "The presigned URL to upload the file to"
            }
          },
          required: ["filepath", "upload_url"]
        }
      },
      {
        name: "list_files",
        description: "Retrieves a list of the 10 most recently uploaded files.",
        inputSchema: {
          type: "object",
          properties: {},
          required: []
        }
      },
      {
        name: "get_file",
        description: "Retrieve information about a specific file by its ID, including its status and metadata.",
        inputSchema: {
          type: "object",
          properties: {
            file_id: {
              type: "string",
              description: "The ID of the file to retrieve"
            }
          },
          required: ["file_id"]
        }
      },
      {
        name: "delete_file",
        description: "Delete a specific file by its ID.",
        inputSchema: {
          type: "object",
          properties: {
            file_id: {
              type: "string",
              description: "The ID of the file to delete"
            }
          },
          required: ["file_id"]
        }
      },
      // Webhook management tools
      {
        name: "create_webhook",
        description: "Register a webhook to receive real-time notifications for task events. Returns webhook_id.",
        inputSchema: {
          type: "object",
          properties: {
            url: {
              type: "string",
              description: "The webhook URL to receive notifications"
            }
          },
          required: ["url"]
        }
      },
      {
        name: "delete_webhook",
        description: "Remove a previously registered webhook.",
        inputSchema: {
          type: "object",
          properties: {
            webhook_id: {
              type: "string",
              description: "The ID of the webhook to delete"
            }
          },
          required: ["webhook_id"]
        }
      }
    ]
  };
});

/**
 * Handler for tool execution
 */
server.setRequestHandler(CallToolRequestSchema, async (request) => {
  const { name, arguments: args } = request.params;

  try {
    switch (name) {
      // Task management tools
      case "create_task": {
        const result = await manusApiRequest("/v1/tasks", "POST", args);
        return {
          content: [{
            type: "text",
            text: JSON.stringify(result, null, 2)
          }]
        };
      }

      case "get_task": {
        const taskId = args?.task_id;
        if (!taskId) {
          throw new Error("task_id is required");
        }
        const result = await manusApiRequest(`/v1/tasks/${taskId}`, "GET");
        return {
          content: [{
            type: "text",
            text: JSON.stringify(result, null, 2)
          }]
        };
      }

      case "list_tasks": {
        // Build query parameters
        const queryParams = new URLSearchParams();

        if (args?.after) queryParams.append("after", String(args.after));
        if (args?.limit) queryParams.append("limit", String(args.limit));
        if (args?.order) queryParams.append("order", String(args.order));
        if (args?.orderBy) queryParams.append("orderBy", String(args.orderBy));
        if (args?.query) queryParams.append("query", String(args.query));
        if (args?.status && Array.isArray(args.status)) {
          args.status.forEach((s: string) => queryParams.append("status", s));
        }
        if (args?.createdAfter) queryParams.append("createdAfter", String(args.createdAfter));
        if (args?.createdBefore) queryParams.append("createdBefore", String(args.createdBefore));

        const endpoint = `/v1/tasks${queryParams.toString() ? `?${queryParams.toString()}` : ""}`;
        const result = await manusApiRequest(endpoint, "GET");
        return {
          content: [{
            type: "text",
            text: JSON.stringify(result, null, 2)
          }]
        };
      }

      case "update_task": {
        const taskId = args?.task_id;
        if (!taskId) {
          throw new Error("task_id is required");
        }
        const { task_id, ...updateData } = args as any;
        const result = await manusApiRequest(`/v1/tasks/${taskId}`, "PUT", updateData);
        return {
          content: [{
            type: "text",
            text: JSON.stringify(result, null, 2)
          }]
        };
      }

      case "delete_task": {
        const taskId = args?.task_id;
        if (!taskId) {
          throw new Error("task_id is required");
        }
        await manusApiRequest(`/v1/tasks/${taskId}`, "DELETE");
        return {
          content: [{
            type: "text",
            text: `Task ${taskId} deleted successfully`
          }]
        };
      }

      // File management tools
      case "create_file": {
        const result = await manusApiRequest("/v1/files", "POST", args);
        return {
          content: [{
            type: "text",
            text: JSON.stringify(result, null, 2)
          }]
        };
      }

      case "upload_file": {
        const filepath = String(args?.filepath || "");
        const uploadUrl = String(args?.upload_url || "");

        if (!filepath || !uploadUrl) {
          throw new Error("filepath and upload_url are required");
        }

        // Read file from local filesystem
        const fs = await import('fs/promises');
        const fileBuffer = await fs.readFile(filepath);

        // Upload to S3 presigned URL
        const uploadResponse = await fetch(uploadUrl, {
          method: "PUT",
          body: fileBuffer,
          headers: {
            "Content-Type": "application/octet-stream"
          }
        });

        if (!uploadResponse.ok) {
          throw new Error(`Failed to upload file: ${uploadResponse.status} ${uploadResponse.statusText}`);
        }

        return {
          content: [{
            type: "text",
            text: `File uploaded successfully from ${filepath}`
          }]
        };
      }

      case "list_files": {
        const result = await manusApiRequest("/v1/files", "GET");
        return {
          content: [{
            type: "text",
            text: JSON.stringify(result, null, 2)
          }]
        };
      }

      case "get_file": {
        const fileId = args?.file_id;
        if (!fileId) {
          throw new Error("file_id is required");
        }
        const result = await manusApiRequest(`/v1/files/${fileId}`, "GET");
        return {
          content: [{
            type: "text",
            text: JSON.stringify(result, null, 2)
          }]
        };
      }

      case "delete_file": {
        const fileId = args?.file_id;
        if (!fileId) {
          throw new Error("file_id is required");
        }
        await manusApiRequest(`/v1/files/${fileId}`, "DELETE");
        return {
          content: [{
            type: "text",
            text: `File ${fileId} deleted successfully`
          }]
        };
      }

      // Webhook management tools
      case "create_webhook": {
        const url = args?.url;
        if (!url) {
          throw new Error("url is required");
        }
        const result = await manusApiRequest("/v1/webhooks", "POST", {
          webhook: { url }
        });
        return {
          content: [{
            type: "text",
            text: JSON.stringify(result, null, 2)
          }]
        };
      }

      case "delete_webhook": {
        const webhookId = args?.webhook_id;
        if (!webhookId) {
          throw new Error("webhook_id is required");
        }
        await manusApiRequest(`/v1/webhooks/${webhookId}`, "DELETE");
        return {
          content: [{
            type: "text",
            text: `Webhook ${webhookId} deleted successfully`
          }]
        };
      }

      default:
        throw new Error(`Unknown tool: ${name}`);
    }
  } catch (error) {
    return {
      content: [{
        type: "text",
        text: `Error: ${error instanceof Error ? error.message : String(error)}`
      }],
      isError: true
    };
  }
});

/**
 * Start the server using stdio transport
 */
async function main() {
  const transport = new StdioServerTransport();
  await server.connect(transport);
  console.error("Manus MCP Server running on stdio");
}

main().catch((error) => {
  console.error("Server error:", error);
  process.exit(1);
});
