import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { App as AntApp, ConfigProvider } from "antd";
import enGB from "antd/locale/en_GB";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter } from "react-router-dom";
import { AuthProvider } from "@/auth/AuthContext";
import { App } from "./App";
import "./styles.css";

const queryClient = new QueryClient({
  defaultOptions: {
    queries: { retry: 1, refetchOnWindowFocus: false, staleTime: 15_000 },
  },
});

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <ConfigProvider
      locale={enGB}
      theme={{
        token: {
          colorPrimary: "#19110b",
          colorLink: "#7a5c2e",
          colorInfo: "#b08d57",
          colorSuccess: "#3f7d58",
          colorError: "#b4443a",
          colorWarning: "#c08a2b",
          colorTextBase: "#19110b",
          colorBgLayout: "#f6f3ee",
          colorBorder: "#d9d2c6",
          colorBorderSecondary: "#e9e4db",
          borderRadius: 10,
          controlHeight: 38,
          fontSize: 14,
          fontFamily: "Inter, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif",
        },
        components: {
          Button: { fontWeight: 500, defaultShadow: "none", primaryShadow: "none" },
          Card: { headerFontSize: 14.5 },
          Tabs: { itemSelectedColor: "#19110b", itemHoverColor: "#19110b", inkBarColor: "#b08d57" },
          Switch: { colorPrimary: "#3f7d58", colorPrimaryHover: "#357050" },
          Table: { headerBg: "#faf8f4" },
        },
      }}
    >
      <AntApp>
        <QueryClientProvider client={queryClient}>
          <BrowserRouter>
            <AuthProvider>
              <App />
            </AuthProvider>
          </BrowserRouter>
        </QueryClientProvider>
      </AntApp>
    </ConfigProvider>
  </StrictMode>,
);
