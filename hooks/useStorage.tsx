import { useQuery } from "@tanstack/react-query";
import type { WxtStorageItem } from "wxt/storage";

export const useStorage = <TValue, TMetadata extends Record<string, unknown>>(
  cacheKey: string,
  storageItem: WxtStorageItem<TValue, TMetadata>,
) => {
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

  return [query, setValue] as const;
};
