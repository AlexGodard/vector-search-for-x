import * as React from "react";
import { EyeClosedIcon, EyeOpenIcon } from "@radix-ui/react-icons";

import { cn } from "@/lib/utils";

export interface InputProps
  extends React.InputHTMLAttributes<HTMLInputElement> {
  icon?: React.ReactNode;
  leftIcon?: React.ReactNode;
  wrapperClassName?: string;
}

const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ className, type, icon, leftIcon, wrapperClassName, ...props }, ref) => {
    const [showPassword, setShowPassword] = React.useState(false);
    const togglePasswordVisibility = () => setShowPassword(!showPassword);
    const getType = () => {
      if (type === "password") {
        return showPassword ? "text" : "password";
      }
      return type;
    };
    const input = (
      <input
        type={getType()}
        className={cn(
          "flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-sm transition-colors file:border-0 file:bg-transparent file:text-sm file:font-medium placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50",
          leftIcon ? "pl-12" : "",
          className,
        )}
        ref={ref}
        {...props}
      />
    );
    if (!icon && type !== "password" && !leftIcon) {
      return input;
    }
    return (
      <div className={cn("relative", wrapperClassName)}>
        {leftIcon && (
          <div className="absolute inset-y-0 left-0 flex items-center pl-3 text-gray-400">
            {leftIcon}
          </div>
        )}
        {input}
        <div
          className={cn(
            "absolute inset-y-0 right-0 flex items-center pr-3 text-gray-400",
            type === "password" ? "cursor-pointer" : "",
          )}
          onClick={type === "password" ? togglePasswordVisibility : undefined}
        >
          {type === "password" ? (
            showPassword ? (
              <EyeOpenIcon className="h-4 w-4" />
            ) : (
              <EyeClosedIcon className="h-4 w-4" />
            )
          ) : (
            icon
          )}
        </div>
      </div>
    );
  },
);
Input.displayName = "Input";

export { Input };
