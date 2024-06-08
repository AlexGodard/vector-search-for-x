import { ErrorBoundary } from "react-error-boundary";

import "../../assets/content.css";

import { useState } from "react";
import { MagnifyingGlassIcon } from "@radix-ui/react-icons";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useDebounce } from "@uidotdev/usehooks";

import { Input } from "@acme/ui/input";

import Fallback from "../content/components/error-boundary-fallback";
import { ThemeProvider } from "../content/components/theme-provider";
import { VectorSearch } from "../content/components/vector-search";
import { sentry } from "../lib/sentry";

const queryClient = new QueryClient({
  defaultOptions: { queries: { refetchOnWindowFocus: false, retry: false } },
});

function App() {
  const [searchQuery, setSearchQuery] = useState("");
  const debouncedSearchQuery = useDebounce(searchQuery, 500);
  return (
    <ErrorBoundary
      FallbackComponent={Fallback}
      onError={(error) => {
        sentry.captureException(error);
      }}
    >
      <QueryClientProvider client={queryClient}>
        <ThemeProvider>
          <div className="min-h-[599px] divide-y">
            <div className="p-4 text-xl font-semibold">Vector Search for X</div>
            <div className="p-2">
              <Input
                className="rounded-full"
                onChange={(event) => setSearchQuery(event.target.value)}
                value={searchQuery}
                placeholder="Search"
                leftIcon={<MagnifyingGlassIcon />}
              />
            </div>
            <VectorSearch
              opened={true}
              searchQuery={debouncedSearchQuery}
              renderingMethod="jsx"
            />
          </div>
        </ThemeProvider>
      </QueryClientProvider>
    </ErrorBoundary>
  );
}

export default App;
