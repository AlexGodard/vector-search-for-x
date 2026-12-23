import type { ForwardRefExoticComponent, RefAttributes } from "react";
import React from "react";
import { ExclamationTriangleIcon } from "@radix-ui/react-icons";
import type { IconProps } from "@radix-ui/react-icons/dist/types";

import { cn } from "@/lib/utils";

export const NonIdealState = ({
  title,
  description,
  action,
  icon = ExclamationTriangleIcon,
  className,
  iconClassName,
}: {
  title: string;
  description?: React.ReactNode;
  action?: React.ReactNode;
  icon?: ForwardRefExoticComponent<IconProps & RefAttributes<SVGSVGElement>>;
  iconClassName?: string;
  className?: string;
}) => {
  const Icon = icon;
  return (
    <div className={cn("py-12 text-center", className)}>
      <Icon
        className={cn("mx-auto h-12 w-12 text-muted-foreground", iconClassName)}
      />
      <h3 className="mt-2 text-lg font-semibold text-primary">{title}</h3>
      {description && (
        <div className="mt-1 flex justify-center text-sm text-muted-foreground">
          {description}
        </div>
      )}
      {action && <div className={description ? "mt-6" : "mt-1"}>{action}</div>}
    </div>
  );
};
