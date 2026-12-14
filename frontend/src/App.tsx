import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import * as Tooltip from "@radix-ui/react-tooltip";
import { BrowserRouter, Link, Route, Routes } from "react-router-dom";
import { Toaster } from "sonner";
import styles from "./App.module.css";
import { TopBar } from "./components/TopBar";
import { useTheme } from "./lib/useTheme";
import { ContactDetailPage } from "./pages/Contacts/ContactDetailPage";
import { ContactsPage } from "./pages/Contacts/ContactsPage";
import { DashboardPage } from "./pages/Dashboard/DashboardPage";
import { DealDetailPage } from "./pages/Deals/DealDetailPage";
import { DealsPage } from "./pages/Deals/DealsPage";
import { OrganizationDetailPage } from "./pages/Organizations/OrganizationDetailPage";
import { OrganizationsPage } from "./pages/Organizations/OrganizationsPage";
import { PipelinePage } from "./pages/Pipeline/PipelinePage";

const queryClient = new QueryClient({
  defaultOptions: {
    queries: { retry: 1, refetchOnWindowFocus: false, staleTime: 10_000 },
  },
});

function NotFound() {
  return (
    <div className={styles.notFound}>
      <h1>Page not found</h1>
      <p>There's nothing at this address.</p>
      <Link to="/" className="btn">
        Go to the dashboard
      </Link>
    </div>
  );
}

const toastStyle = {
  fontFamily: "var(--font-sans)",
  background: "var(--panel)",
  color: "var(--ink)",
};

export function App() {
  const { theme } = useTheme();
  return (
    <QueryClientProvider client={queryClient}>
      <Tooltip.Provider delayDuration={300}>
        <BrowserRouter>
          <div className={styles.shell}>
            <TopBar />
            <main>
              <Routes>
                <Route path="/" element={<DashboardPage />} />
                <Route path="/organizations" element={<OrganizationsPage />} />
                <Route path="/organizations/:id" element={<OrganizationDetailPage />} />
                <Route path="/contacts" element={<ContactsPage />} />
                <Route path="/contacts/:id" element={<ContactDetailPage />} />
                <Route path="/deals" element={<DealsPage />} />
                <Route path="/deals/:id" element={<DealDetailPage />} />
                <Route path="/pipeline" element={<PipelinePage />} />
                <Route path="*" element={<NotFound />} />
              </Routes>
            </main>
          </div>
        </BrowserRouter>
        <Toaster position="bottom-right" theme={theme} toastOptions={{ style: toastStyle }} />
      </Tooltip.Provider>
    </QueryClientProvider>
  );
}
