import { useEffect, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import type { WxtStorageItem } from "wxt/storage";

export const useStorage = <TValue, TMetadata extends Record<string, unknown>>(
  cacheKey: string,
  storageItem: WxtStorageItem<TValue, TMetadata>,
  initialWatchEnabled = false,
) => {
  const queryClient = useQueryClient();
  const unwatchRef = useRef<(() => void) | null>(null);
  const [isWatchEnabled, setIsWatchEnabled] = useState(initialWatchEnabled);

  const query = useQuery<TValue>({
    queryKey: ["storage", cacheKey],
    queryFn: () => storageItem.getValue(),
  });

  const setValue = async (
    value: Partial<TValue> | TValue,
    options: { replace?: boolean } = { replace: false },
  ) => {
    if (typeof value === "object" && !options.replace) {
      await storageItem.setValue({
        ...(await storageItem.getValue()),
        ...value,
      });
    } else {
      await storageItem.setValue(value as TValue);
    }
    await query.refetch();
    return storageItem.getValue();
  };

  useEffect(() => {
    if (isWatchEnabled) {
      const unwatch = storageItem.watch((newValue) => {
        queryClient.setQueryData(["storage", cacheKey], newValue);
      });

      unwatchRef.current = unwatch;

      return () => {
        if (unwatchRef.current) {
          unwatchRef.current();
          unwatchRef.current = null;
        }
      };
    } else {
      if (unwatchRef.current) {
        unwatchRef.current();
        unwatchRef.current = null;
      }
    }
  }, [storageItem, cacheKey, queryClient, isWatchEnabled]);

  const toggleWatch = (enable?: boolean) => {
    setIsWatchEnabled((prev) => enable ?? !prev);
  };

  return [query, setValue, toggleWatch, isWatchEnabled] as const;
};
