import { createContext, useContext, useEffect } from "react";
import { z } from "zod";

import { useStorage } from "../../../hooks/useStorage";
import { themeItem } from "../../../utils/storage";

export type Theme = "rgb(0, 0, 0)" | "rgb(21, 32, 43)" | "rgb(255, 255, 255)";

interface ThemeProviderProps {
  children: React.ReactNode;
  detectTheme?: boolean;
}

interface ThemeProviderState {
  theme?: Theme;
  setTheme: (theme: Theme) => void;
}

const initialState: ThemeProviderState = {
  theme: undefined,
  setTheme: () => null,
};

const ThemeProviderContext = createContext<ThemeProviderState>(initialState);

export function ThemeProvider({ children, ...props }: ThemeProviderProps) {
  const [theme, setTheme] = useStorage("theme", themeItem);

  useEffect(() => {
    // eslint-disable-next-line @typescript-eslint/no-unnecessary-condition
    if (!theme.data && theme.isSuccess) {
      if (props.detectTheme) {
        const capturedBackgroundColor = z
          .enum(["rgb(0, 0, 0)", "rgb(21, 32, 43)", "rgb(255, 255, 255)"])
          .parse(document.body.style.backgroundColor);
        void setTheme(capturedBackgroundColor);
      } else {
        void setTheme(
          window.matchMedia("(prefers-color-scheme: dark)").matches
            ? "rgb(0, 0, 0)"
            : "rgb(255, 255, 255)",
        );
      }
    }
    const root = document.documentElement;

    root.classList.remove("light", "dark", "dim");

    if (theme.data === "rgb(0, 0, 0)") {
      root.classList.add("dark");
      root.style.colorScheme = "dark";
    } else if (theme.data === "rgb(21, 32, 43)") {
      root.classList.add("dim");
      root.style.colorScheme = "dark";
    } else if (theme.data === "rgb(255, 255, 255)") {
      root.classList.add("light");
      root.style.colorScheme = "light";
    }
  }, [theme.data, props.detectTheme, setTheme, theme.isSuccess]);

  const value = {
    theme: theme.data,
    setTheme,
  };

  if (!value.theme) {
    return <div>No theme</div>;
  }

  return (
    <ThemeProviderContext.Provider {...props} value={value}>
      {children}
    </ThemeProviderContext.Provider>
  );
}

export const useTheme = () => {
  return useContext(ThemeProviderContext);
};
