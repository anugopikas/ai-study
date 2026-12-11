import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { vi } from "vitest";
import { AuthProvider } from "./context/AuthContext";
import { normalizeApiBase, setStoredToken } from "./api/client";
import App from "./App";

function renderApp(route = "/") {
  return render(
    <MemoryRouter initialEntries={[route]}>
      <AuthProvider>
        <App />
      </AuthProvider>
    </MemoryRouter>
  );
}

function mockFetchJson(routes) {
  return vi.spyOn(globalThis, "fetch").mockImplementation(async (url, options = {}) => {
    const method = (options.method || "GET").toUpperCase();
    const path = String(url).replace(/^https?:\/\/[^/]+/, "").replace(/^\/api/, "");
    const key = `${method} ${path}`;
    const handler = routes[key];
    if (!handler) {
      return {
        ok: false,
        status: 404,
        headers: { get: () => "application/json" },
        json: async () => ({ message: `Unmocked route: ${key}` }),
      };
    }
    const result = typeof handler === "function" ? await handler(options) : handler;
    const status = result.status || 200;
    return {
      ok: status >= 200 && status < 300,
      status,
      headers: { get: () => "application/json" },
      json: async () => result.body,
    };
  });
}

describe("AI Study Assistant Frontend", () => {
  afterEach(() => {
    vi.restoreAllMocks();
    setStoredToken("");
  });

  test("normalizes API base URLs cleanly", () => {
    expect(normalizeApiBase("")).toBe("/api");
    expect(normalizeApiBase("https://api.example.com")).toBe("https://api.example.com/api");
    expect(normalizeApiBase("https://api.example.com/api/")).toBe("https://api.example.com/api");
    expect(normalizeApiBase("http://localhost:5000/api")).toBe("http://localhost:5000/api");
  });

  test("renders landing, login, register, and protects private routes", () => {
    renderApp("/");
    expect(screen.getByText(/Learn smarter/i)).toBeInTheDocument();
    expect(screen.getByText(/Create Free Account/i)).toBeInTheDocument();

    renderApp("/login");
    expect(screen.getByRole("heading", { name: /Student Login/i })).toBeInTheDocument();

    renderApp("/register");
    expect(screen.getByRole("heading", { name: /Create your student account/i })).toBeInTheDocument();

    renderApp("/dashboard");
    expect(screen.getAllByRole("heading", { name: /Student Login/i }).length).toBeGreaterThan(0);
  });

  test("displays server error on invalid login and navigates to dashboard on success", async () => {
    const user = userEvent.setup();
    mockFetchJson({
      "POST /auth/login": ({ body }) => {
        const parsed = JSON.parse(body);
        if (parsed.password === "wrong") {
          return { status: 401, body: { message: "Invalid email or password." } };
        }
        return {
          status: 200,
          body: {
            token: "jwt-token-123",
            user: { id: "u1", name: "Ananya", email: parsed.email },
          },
        };
      },
      "GET /dashboard/stats": {
        body: {
          totalMaterials: 2,
          totalQuizzes: 1,
          totalAttempts: 1,
          averageScore: 80,
          recentActivity: [],
          learningProgress: { completionPercentage: 70, summary: "Good progress" },
        },
      },
    });

    renderApp("/login");
    await user.type(screen.getByLabelText(/Email Address/i), "ananya@example.com");
    await user.type(screen.getByLabelText(/Password/i), "wrong");
    await user.click(screen.getByRole("button", { name: /Sign In/i }));

    expect(await screen.findByRole("alert")).toHaveTextContent("Invalid email or password.");

    await user.clear(screen.getByLabelText(/Password/i));
    await user.type(screen.getByLabelText(/Password/i), "correct123");
    await user.click(screen.getByRole("button", { name: /Sign In/i }));

    expect(await screen.findByText(/Welcome back, Ananya/i)).toBeInTheDocument();
  });

  test("lists, edits, and deletes study materials for authenticated user", async () => {
    const user = userEvent.setup();
    setStoredToken("valid-token");
    mockFetchJson({
      "GET /auth/profile": { body: { user: { id: "u1", name: "Ananya", email: "a@example.com" } } },
      "GET /materials": {
        body: {
          materials: [
            {
              _id: "m1",
              title: "DBMS Notes",
              subject: "DBMS",
              fileType: "note",
              preview: "1NF, 2NF, 3NF",
              chunkCount: 1,
              createdAt: "2026-01-01T00:00:00Z",
            },
          ],
        },
      },
      "GET /materials/m1": {
        body: {
          material: {
            _id: "m1",
            title: "DBMS Notes",
            subject: "DBMS",
            fileType: "note",
            content: "1NF, 2NF, 3NF",
            chunkCount: 1,
            pageCount: 1,
          },
        },
      },
      "PUT /materials/m1": {
        body: {
          material: {
            _id: "m1",
            title: "DBMS Normalization",
            subject: "Databases",
            fileType: "note",
            content: "1NF, 2NF, 3NF, BCNF",
            preview: "1NF, 2NF, 3NF, BCNF",
            chunkCount: 1,
            pageCount: 1,
          },
        },
      },
      "DELETE /materials/m1": { body: { message: "Study material deleted successfully." } },
    });

    renderApp("/materials");
    expect(await screen.findByText("DBMS Notes")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /^Edit$/i }));
    const titleInput = await screen.findByLabelText(/^Title$/i);
    await user.clear(titleInput);
    await user.type(titleInput, "DBMS Normalization");
    await user.click(screen.getByRole("button", { name: /Save Changes/i }));

    expect(await screen.findByText("Study material updated successfully.")).toBeInTheDocument();
    expect(screen.getAllByRole("heading", { name: "DBMS Normalization" })).toHaveLength(2);

    await user.click(screen.getByRole("button", { name: /^Delete$/i }));
    await user.click(screen.getByRole("button", { name: /^Confirm$/i }));
    await waitFor(() => {
      expect(screen.getByText(/Your library is empty/i)).toBeInTheDocument();
    });
  });

  test("runs grounded AI chat and displays source citations", async () => {
    const user = userEvent.setup();
    setStoredToken("valid-token");
    mockFetchJson({
      "GET /auth/profile": { body: { user: { id: "u1", name: "Ananya", email: "a@example.com" } } },
      "GET /materials": {
        body: { materials: [{ _id: "m1", title: "DBMS Notes", subject: "DBMS" }] },
      },
      "GET /ai/history": { body: { messages: [] } },
      "POST /ai/ask": {
        body: {
          answer: "Normalization eliminates redundant data.",
          grounded: true,
          sources: [{ title: "DBMS Notes", pageNumber: 1, chunkIndex: 0, excerpt: "Normalization..." }],
        },
      },
    });

    renderApp("/chat");
    const input = await screen.findByPlaceholderText(/Ask a question about your uploaded study materials/i);
    await waitFor(() => expect(screen.getByRole("button", { name: /Ask AI/i })).not.toBeDisabled());
    await user.type(input, "What is normalization?");
    await user.click(screen.getByRole("button", { name: /Ask AI/i }));

    expect(await screen.findByText("Normalization eliminates redundant data.")).toBeInTheDocument();
    expect(screen.getByText(/Referenced Sources:/i)).toBeInTheDocument();
  });

  test("generates, takes, and submits a quiz with server-graded results", async () => {
    const user = userEvent.setup();
    setStoredToken("valid-token");
    mockFetchJson({
      "GET /auth/profile": { body: { user: { id: "u1", name: "Ananya", email: "a@example.com" } } },
      "GET /materials": {
        body: { materials: [{ _id: "m1", title: "Java OOP", subject: "Java" }] },
      },
      "GET /quizzes": { body: { quizzes: [] } },
      "POST /ai/generate-quiz": {
        status: 201,
        body: {
          quiz: {
            _id: "q1",
            title: "Java OOP (medium) Quiz",
            difficulty: "medium",
            questions: [
              { question: "What is encapsulation?", options: ["Bundling data", "Sorting", "Routing", "Styling"] },
            ],
          },
        },
      },
      "GET /quizzes/q1": {
        body: {
          quiz: {
            _id: "q1",
            title: "Java OOP (medium) Quiz",
            difficulty: "medium",
            questions: [
              { question: "What is encapsulation?", options: ["Bundling data", "Sorting", "Routing", "Styling"] },
            ],
          },
        },
      },
      "POST /quizzes/submit": {
        status: 201,
        body: {
          attemptId: "att1",
          quizId: "q1",
          quizTitle: "Java OOP (medium) Quiz",
          score: 1,
          total: 1,
          percentage: 100,
          results: [
            {
              question: "What is encapsulation?",
              options: ["Bundling data", "Sorting", "Routing", "Styling"],
              selectedIndex: 0,
              correctIndex: 0,
              isCorrect: true,
              explanation: "Encapsulation bundles data and methods.",
            },
          ],
        },
      },
    });

    renderApp("/quizzes/generate");
    const genBtn = await screen.findByRole("button", { name: /Generate Quiz/i });
    await user.click(genBtn);

    expect(await screen.findByText(/What is encapsulation\?/i)).toBeInTheDocument();
    await user.click(screen.getByLabelText("Bundling data"));
    await user.click(screen.getByRole("button", { name: /Submit Quiz Answers/i }));

    expect(await screen.findByText("100%")).toBeInTheDocument();
    expect(screen.getByText(/Encapsulation bundles data and methods/i)).toBeInTheDocument();
  });
});
