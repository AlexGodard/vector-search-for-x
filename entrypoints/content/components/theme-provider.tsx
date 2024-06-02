import { createContext, useContext, useEffect } from "react";

import { useStorage } from "../../../hooks/useStorage";
import { themeItem } from "../../../utils/storage";
import { startCapturingAvatar } from "../templates/avatar";
import { startCapturingLoading } from "../templates/loading";
import { startCapturingTweetWithPhoto } from "../templates/tweet-with-photo";
import { startCapturingTweetWithVideo } from "../templates/tweet-with-video";

type Theme = "rgb(0, 0, 0)" | "rgb(21, 32, 43)" | "rgb(255, 255, 255)";

interface ThemeProviderProps {
  children: React.ReactNode;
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
    if (!theme.data) {
      const capturedBackgroundColor = document.body.style.backgroundColor;
      void setTheme(capturedBackgroundColor);
      return;
    }
    const root = document.documentElement;

    root.classList.remove("light", "dark", "dim");

    if (theme.data === "rgb(0, 0, 0)") {
      root.classList.add("dark");
    } else if (theme.data === "rgb(21, 32, 43)") {
      root.classList.add("dim");
    } else if (theme.data === "rgb(255, 255, 255)") {
      root.classList.add("light");
    }
    void startCapturingTweetWithPhoto();
    void startCapturingTweetWithVideo();
    void startCapturingAvatar();
    void startCapturingLoading();
  }, [theme.data]);

  const value = {
    theme: theme.data,
    setTheme,
  };

  if (!value.theme) {
    return null;
  }

  return (
    <ThemeProviderContext.Provider {...props} value={value}>
      {children}
    </ThemeProviderContext.Provider>
  );
}

export const useTheme = () => {
  const context = useContext(ThemeProviderContext);

  return context;
};
