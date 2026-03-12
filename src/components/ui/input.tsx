import * as React from "react";
import { cn } from "@/lib/utils";

const Input = React.forwardRef<HTMLInputElement, React.ComponentProps<"input">>(
  ({ className, type, onChange, value, maxLength, ...props }, ref) => {
    const limit = maxLength ?? 140;
    const limit = 140;
    const count = typeof value === "string" ? value.length : 0;

    const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
      if (onChange) {
        onChange(e);
      }
    };

    return (
      <div className="w-full">
        <input
          type={type}
          className={cn(
            "flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-base ring-offset-background file:border-0 file:bg-transparent file:text-sm file:font-medium file:text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50 md:text-sm",
            className,
          )}
          ref={ref}
          onChange={handleChange}
          {...props}
        />
        <p
          className={cn(
            "mt-1 text-xs text-right",
            count >= limit
              ? "text-destructive"
              : count >= 130
              ? "text-orange-500"
              : count >= 120
              ? "text-yellow-500"
              : "text-muted-foreground"
          )}
        >
          {count}/{limit}
        </p>
      </div>
    );
  },
);
Input.displayName = "Input";

export { Input };
