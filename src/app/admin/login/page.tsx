import { LoginForm } from "./LoginForm";

export default function LoginPage() {
  return (
    <main className="wrap">
      <div className="notice" style={{ textAlign: "left" }}>
        <h2>Painel de aulas</h2>
        <LoginForm />
      </div>
    </main>
  );
}
