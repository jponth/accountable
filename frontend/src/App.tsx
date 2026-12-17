import { QueryClientProvider } from "@tanstack/react-query";
import * as Tooltip from "@radix-ui/react-tooltip";
import { useEffect } from "react";
import { BrowserRouter, Link, Route, Routes } from "react-router-dom";
import { Toaster } from "sonner";
import styles from "./App.module.css";
import { startSession, useSession } from "./api/auth";
import { queryClient } from "./api/queryClient";
import { TopBar } from "./components/TopBar";
import { useTheme } from "./lib/useTheme";
import { ContactDetailPage } from "./pages/Contacts/ContactDetailPage";
import { ContactsPage } from "./pages/Contacts/ContactsPage";
import { DashboardPage } from "./pages/Dashboard/DashboardPage";
import { DealDetailPage } from "./pages/Deals/DealDetailPage";
import { DealsPage } from "./pages/Deals/DealsPage";
import { DeliveriesPage } from "./pages/Deliveries/DeliveriesPage";
import { DeliveryDetailPage } from "./pages/Deliveries/DeliveryDetailPage";
import { OrganizationDetailPage } from "./pages/Organizations/OrganizationDetailPage";
import { OrganizationsPage } from "./pages/Organizations/OrganizationsPage";
import { PipelinePage } from "./pages/Pipeline/PipelinePage";
import { SignInPage } from "./pages/SignIn/SignInPage";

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

function Shell() {
  return (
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
          <Route path="/deliveries" element={<DeliveriesPage />} />
          <Route path="/deliveries/:dealId" element={<DeliveryDetailPage />} />
          <Route path="/pipeline" element={<PipelinePage />} />
          <Route path="*" element={<NotFound />} />
        </Routes>
      </main>
    </div>
  );
}

/** Signed out, every URL shows sign-in and keeps the URL (AUTH-01). The shell is keyed by
 * user, so nothing from one session (open dialogs, typed input) survives into the next. */
function Screen() {
  const session = useSession();
  if (session.status === "loading") return <div className={styles.loading} aria-busy="true" />;
  if (session.status === "signedOut") return <SignInPage />;
  return <Shell key={session.user.id} />;
}

export function App() {
  const { theme } = useTheme();
  useEffect(() => {
    void startSession();
  }, []);
  return (
    <QueryClientProvider client={queryClient}>
      <Tooltip.Provider delayDuration={300}>
        <BrowserRouter>
          <Screen />
        </BrowserRouter>
        <Toaster position="bottom-right" theme={theme} toastOptions={{ style: toastStyle }} />
      </Tooltip.Provider>
    </QueryClientProvider>
  );
}
