import * as React from "react";
import { cn } from "./cn";
import { textAreaEditorLook, textFieldLook } from "./text-field";

/** The shared multi-line text field. Use it inside `Field` for the label, help, and error. */
export function Textarea({ size = "default", className, ...props }: React.ComponentProps<"textarea"> & {
  /** "editor" is the large writing area, for a body that needs room. */
  size?: "default" | "editor";
}) {
  return <textarea data-slot="textarea" data-size={size} className={cn(textFieldLook, "md:py-2", size === "editor" && textAreaEditorLook, className)} {...props} />;
}
