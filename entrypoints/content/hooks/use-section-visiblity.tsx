import { useEffect } from "react";
import { useQueryClient } from "@tanstack/react-query";

export const useSectionVisibility = (opened: boolean) => {
  const client = useQueryClient();

  useEffect(() => {
    const section = [
      ...document.querySelectorAll(
        'div[data-testid="primaryColumn"] > div > div',
      ),
    ].pop() as HTMLElement;

    // Add transition styles
    section.style.transition = "opacity 200ms";

    let timeoutId: NodeJS.Timeout | undefined;

    if (opened) {
      // @ts-expect-error Bad Types
      timeoutId = setTimeout(() => {
        section.style.visibility = "hidden";
        section.style.height = "0px";
      }, 1000);

      section.style.overflow = "hidden";
      section.style.opacity = "0";
    } else {
      if (timeoutId) {
        clearTimeout(timeoutId);
      }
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
