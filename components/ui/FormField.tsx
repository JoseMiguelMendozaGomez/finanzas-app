/**
 * FormField — wrapper de compatibilidad sobre Input.
 *
 * Mantiene la API que ya usan LoginForm y RegisterForm
 * (labelSuffix) sin romper nada.
 */
import Input from "@/components/ui/Input";

interface FormFieldProps {
  id: string;
  label: string;
  type?: "text" | "email" | "password";
  placeholder?: string;
  autoComplete?: string;
  /** Slot derecho junto al label */
  labelSuffix?: React.ReactNode;
  /** Mensaje de error — activa estilos de error */
  error?: string;
  /** Convierte el campo en controlado por React (ver lib/hooks/useFormFields) */
  value?: string;
  onChange?: React.ChangeEventHandler<HTMLInputElement>;
}

export default function FormField({
  id,
  label,
  type = "text",
  placeholder,
  autoComplete,
  labelSuffix,
  error,
  value,
  onChange,
}: FormFieldProps) {
  return (
    <Input
      id={id}
      label={label}
      type={type}
      placeholder={placeholder}
      autoComplete={autoComplete}
      labelSuffix={labelSuffix}
      error={error}
      value={value}
      onChange={onChange}
      theme="light"
    />
  );
}
