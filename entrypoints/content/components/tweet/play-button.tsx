import { cn } from "@/lib/utils";

export const PlayButton = ({ className }: { className?: string }) => {
  return (
    <svg
      viewBox="0 0 60 61"
      aria-hidden="true"
      className={cn("size-16", className)}
    >
      <g>
        <circle
          cx="30"
          cy="30.4219"
          fill="#333333"
          opacity="0.6"
          r="30"
        ></circle>
        <path
          d="M22.2275 17.1971V43.6465L43.0304 30.4218L22.2275 17.1971Z"
          fill="white"
        ></path>
      </g>
    </svg>
  );
};
