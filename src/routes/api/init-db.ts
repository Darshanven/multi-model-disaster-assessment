import { createFileRoute } from "@tanstack/react-router";

// In-memory mode: no database needed. This endpoint is kept for compatibility.
export const Route = createFileRoute("/api/init-db")({
  server: {
    handlers: {
      GET: async () => {
        return Response.json({
          success: true,
          message: "Running in in-memory mode. No database setup required.",
          mode: "in-memory",
        });
      },
    },
  },
});
