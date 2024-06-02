import { useEffect } from "react";
import { useQueryClient } from "@tanstack/react-query";

export const useSectionVisibility = (
  opened: boolean,
  ref: React.RefObject<HTMLElement>,
) => {
  const client = useQueryClient();

  useEffect(() => {
    const section = [
      ...document.querySelectorAll(
        'div[data-testid="primaryColumn"] > div > div',
      ),
    ].pop() as HTMLElement;

    // Add transition styles
    section.style.transition = "opacity 1s";

    let timeoutId: NodeJS.Timeout | null = null;

    if (opened) {
      timeoutId = setTimeout(() => {
        section.style.visibility = "hidden";
        section.style.height = "0px";
      }, 1000);

      section.style.overflow = "hidden";
      section.style.opacity = "0";
    } else {
      clearTimeout(timeoutId);
      section.style.visibility = "visible";
      section.style.height = "auto";
      section.style.overflow = "auto";
      section.style.opacity = "1";
      void client.invalidateQueries({ queryKey: ["search"] });
    }

    return () => {
      if (timeoutId) {
        clearTimeout(timeoutId);
      }
    };
  }, [opened, client]);
};
