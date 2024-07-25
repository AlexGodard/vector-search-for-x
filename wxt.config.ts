import react from "@vitejs/plugin-react";
import { defineConfig } from "wxt";

// See https://wxt.dev/api/config.html
export default defineConfig({
  imports: false,
  analysis: {
    enabled: false,
  },
  manifest: {
    permissions: ["storage", "identity"],
    name: "Vector Search for X (formerly Twitter)",
    // @ts-expect-error https://github.com/wxt-dev/wxt/issues/521
    oauth2: {
      client_id:
        "20578513448-grsunfgq680dfh5886am1fp1e24vvcr9.apps.googleusercontent.com",
      project_id: "vector-search-for-x",
      auth_uri: "https://accounts.google.com/o/oauth2/auth",
      token_uri: "https://oauth2.googleapis.com/token",
      auth_provider_x509_cert_url: "https://www.googleapis.com/oauth2/v1/certs",
      scopes: ["https://www.googleapis.com/auth/drive.appdata"],
      key: "MIIBIjANBgkqhkiG9w0BAQEFAAOCAQ8AMIIBCgKCAQEAhQGivm72RqWTkuAWIZ1TlpwDxUJuOLeCHnPf20wMNevfqV9E6F3zO/IAhCTEPuh4rHzVgX6BJ4hHhPJFd0TgLX/JtTQxkDYNP+TO/JJ9rXeOxPsSIJiWRaFoxY5upilYv31+7pfiEFVzR4K0ziLXwO6DxA30kvnhDs5NrvM5FQRZVGSdjHd0PjjH6hnL2RWyU5TpCXI2vNkNicZKdV8AvZnIsqgpCroC4cliyF/Ol2JZTuKxE+APZ1QxGuW7bPtHfwlEojSaWWTQuNXLLaXXhECtY6HKEAyLH8Pa+osADFFWL0AJjD35JDyA64B09+4l5BG1q7Z3hq1nofl3LrI8SwIDAQAB",
    },
  },
  runner: {
    disabled: false,
    startUrls: ["https://x.com"],
  },
  vite: () => ({
    build: {
      sourcemap: false,
      rollupOptions: {
        onwarn(warning, defaultHandler) {
          if (warning.code === "SOURCEMAP_ERROR") {
            return;
          }

          defaultHandler(warning);
        },
      },
    },
    plugins: [react()],
  }),
});
