import { Switch, Route, Router as WouterRouter } from "wouter";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { AuthProvider, useAuth } from "@/context/AuthContext";
import Layout from "@/pages/Layout";
import Login from "@/pages/Login";
import Dashboard from "@/pages/Dashboard";
import Commslink from "@/pages/Commslink";
import LoreDatabanks from "@/pages/LoreDatabanks";
import CodeTerminal from "@/pages/CodeTerminal";
import Configuration from "@/pages/Configuration";
import Logs from "@/pages/Logs";
import NotFound from "@/pages/not-found";

const queryClient = new QueryClient();

function AppRoutes() {
  const { role } = useAuth();

  if (!role) {
    return <Login />;
  }

  return (
    <Layout>
      <Switch>
        <Route path="/" component={Dashboard} />
        <Route path="/commslink" component={Commslink} />
        <Route path="/lore" component={LoreDatabanks} />
        <Route path="/terminal" component={CodeTerminal} />
        <Route path="/config" component={Configuration} />
        <Route path="/logs" component={Logs} />
        <Route component={NotFound} />
      </Switch>
    </Layout>
  );
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <WouterRouter base={import.meta.env.BASE_URL.replace(/\/$/, "")}>
          <AppRoutes />
        </WouterRouter>
      </AuthProvider>
    </QueryClientProvider>
  );
}

export default App;
