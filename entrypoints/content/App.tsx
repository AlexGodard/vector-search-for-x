import { useEffect, useState } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useDebounce } from "@uidotdev/usehooks";
import { cx } from "class-variance-authority";
import qs from "qs";
import { ErrorBoundary } from "react-error-boundary";

import { cn } from "@acme/ui";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@acme/ui/accordion";

import useIsTopTab from "../../hooks/useIsTopTab";
import { sentry } from "../lib/sentry";
import Fallback from "./components/error-boundary-fallback";
import { ThemeProvider, useTheme } from "./components/theme-provider";
import { VectorSearch } from "./components/vector-search";
import { useInputChangeListener } from "./hooks/use-input-change-listener";
import { useSectionVisibility } from "./hooks/use-section-visiblity";

const queryClient = new QueryClient({
  defaultOptions: { queries: { refetchOnWindowFocus: false, retry: false } },
});

export const App = () => {
  const { theme } = useTheme();
  const [opened, setOpened] = useState(false);
  const isTopTab = useIsTopTab();

  useEffect(() => {
    if (!isTopTab) {
      setOpened(false);
    }
  }, [isTopTab]);

  useSectionVisibility(opened);

  const query = qs.parse(window.location.search, {
    ignoreQueryPrefix: true,
    strictNullHandling: true,
  });
  const q = query.q;
  const [input, setInput] = useState<string | undefined>(q as string);
  useInputChangeListener(
    'input[data-testid="SearchBox_Search_Input"]',
    setInput,
  );
  useInputChangeListener('div[data-testid="ScrollSnap-List"]', setInput);
  const debouncedInput = useDebounce(input, 500);

  return (
    <>
      <div
        className={cx(
          "w-full overflow-hidden",
          isTopTab && !opened && "h-auto",
          !isTopTab && "h-0",
        )}
      >
        <div className={cn("z-0 w-full")}>
          <Accordion
            className="border-b-0"
            type="single"
            collapsible
            value={opened ? "item-1" : ""}
            onValueChange={(value) => {
              setOpened(!!value);
            }}
          >
            <AccordionItem value="item-1">
              <AccordionTrigger
                className={cx("w-full px-4", {
                  "hover:bg-[rgba(0,0,0,0.03)]": theme === "rgb(255, 255, 255)",
                  "hover:bg-[rgba(255,255,255,0.03)]":
                    theme === "rgb(21, 32, 43)" || theme === "rgb(0, 0, 0)",
                  "border-b": opened,
                })}
              >
                <div className="flex items-center space-x-2">
                  <div>
                    <svg
                      className="stroke-primary"
                      xmlns="http://www.w3.org/2000/svg"
                      width="24"
                      height="24"
                      viewBox="0 0 24 24"
                      fill="none"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    >
                      <path d="M16 7h.01" />
                      <path d="M3.4 18H12a8 8 0 0 0 8-8V7a4 4 0 0 0-7.28-2.3L2 20" />
                      <path d="m20 7 2 .5-2 .5" />
                      <path d="M10 18v3" />
                      <path d="M14 17.75V21" />
                      <path d="M7 18a6 6 0 0 0 3.84-10.61" />
                    </svg>
                  </div>
                  <div className="text-xl font-semibold">Vector Search</div>
                </div>
              </AccordionTrigger>
              <AccordionContent className="pb-0">
                <VectorSearch
                  tuckAwayFilters={false}
                  opened={opened}
                  searchQuery={debouncedInput}
                  onSearchQueryChange={setInput}
                  saveStateInBrowser={false}
                />
              </AccordionContent>
            </AccordionItem>
          </Accordion>
        </div>
      </div>
    </>
  );
};

const AppWithProviders = () => {
  return (
    <ErrorBoundary
      FallbackComponent={Fallback}
      onError={(error) => sentry.captureException(error)}
    >
      <QueryClientProvider client={queryClient}>
        <ThemeProvider detectTheme>
          <App />
        </ThemeProvider>
      </QueryClientProvider>
    </ErrorBoundary>
  );
};

export default AppWithProviders;
