import { cn } from "../utils/cn";

export default function Logo({ className = "size-7" }) {
  return (
    <img
      src="/nexochat-logo.png"
      alt=""
      aria-hidden="true"
      className={cn("shrink-0 rounded-xl object-contain", className)}
    />
  );
}
