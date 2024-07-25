import { ErrorBoundary } from "react-error-boundary";

import "../../assets/content.css";

import { useEffect, useState } from "react";
import { CrossCircledIcon, MagnifyingGlassIcon } from "@radix-ui/react-icons";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useDebounce } from "@uidotdev/usehooks";

import { Input } from "@acme/ui/input";

import Fallback from "../content/components/error-boundary-fallback";
import { ThemeProvider } from "../content/components/theme-provider";
import { VectorSearch } from "../content/components/vector-search";
import { sentry } from "../lib/sentry";

const queryClient = new QueryClient({
  defaultOptions: { queries: { retry: false, gcTime: 1000 * 60 * 60 * 24 } },
});

function App() {
  const [searchQuery, setSearchQuery] = useState<string | undefined>(undefined);
  const debouncedSearchQuery = useDebounce(searchQuery, 500);
  const [actualSearchQuery, setActualSearchQuery] = useState<
    string | undefined
  >(debouncedSearchQuery);

  useEffect(() => {
    setActualSearchQuery(debouncedSearchQuery);
  }, [debouncedSearchQuery]);

  console.log(actualSearchQuery);

  return (
    <ErrorBoundary
      FallbackComponent={Fallback}
      onError={(error) => {
        sentry.captureException(error);
      }}
    >
      <QueryClientProvider client={queryClient}>
        <ThemeProvider>
          <div className="min-h-[599px] min-w-[598px]">
            <div className="p-4 text-xl font-semibold">Vector Search for X</div>
            <div className="px-4">
              <Input
                className="h-12 rounded-full border-none bg-primary/5 text-[14px]"
                onChange={(event) => setSearchQuery(event.target.value)}
                value={searchQuery ?? ""}
                placeholder="Search"
                leftIcon={<MagnifyingGlassIcon className="size-6" />}
                icon={
                  searchQuery && (
                    <CrossCircledIcon
                      className="size-6 transition hover:cursor-pointer hover:text-gray-400/80"
                      onClick={() => {
                        setSearchQuery(undefined);
                        setActualSearchQuery(undefined);
                      }}
                    />
                  )
                }
              />
            </div>
            <VectorSearch
              saveStateInBrowser
              tuckAwayFilters
              opened={true}
              searchQuery={actualSearchQuery ?? searchQuery}
              onSearchQueryChange={setSearchQuery}
            />
          </div>
        </ThemeProvider>
      </QueryClientProvider>
    </ErrorBoundary>
  );
}

export default App;
