import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { AuthProvider } from "./context/AuthContext";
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

describe("AI Study Assistant Frontend", () => {
  test("renders landing page brand and CTA", () => {
    renderApp("/");
    expect(screen.getByText(/Learn smarter/i)).toBeInTheDocument();
    expect(screen.getByText(/Create Free Account/i)).toBeInTheDocument();
  });

  test("renders student login page", () => {
    renderApp("/login");
    expect(screen.getByRole("heading", { name: /Student Login/i })).toBeInTheDocument();
  });

  test("renders student registration page", () => {
    renderApp("/register");
    expect(screen.getByRole("heading", { name: /Create your student account/i })).toBeInTheDocument();
  });

  test("redirects unauthenticated dashboard visit to login", () => {
    renderApp("/dashboard");
    expect(screen.getByRole("heading", { name: /Student Login/i })).toBeInTheDocument();
  });
});
