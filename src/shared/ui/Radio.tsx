import { forwardRef, useId, type InputHTMLAttributes } from "react";
import { cn } from "@/shared/utils/cn";

type Props = Omit<InputHTMLAttributes<HTMLInputElement>, "type"> & {
  label?: string;
};

/** Radio individual. Para grupos usar RadioGroup en FormField. */
export const Radio = forwardRef<HTMLInputElement, Props>(function Radio(
  { label, className, id, ...rest },
  ref
) {
  const autoId = useId();
  const inputId = id ?? autoId;

  return (
    <label
      htmlFor={inputId}
      className="flex cursor-pointer items-center gap-3 text-label font-semibold text-brand-900"
    >
      <input
        ref={ref}
        id={inputId}
        type="radio"
        className={cn("h-4 w-4 shrink-0 accent-[#118C69]", className)}
        {...rest}
      />
      {label}
    </label>
  );
});
