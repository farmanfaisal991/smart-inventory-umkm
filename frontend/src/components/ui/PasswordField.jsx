import { useState } from "react";
import { Eye, EyeOff } from "lucide-react";
import TextField from "./TextField";

function PasswordField(props) {
  const [visible, setVisible] = useState(false);
  const Icon = visible ? EyeOff : Eye;

  return (
    <TextField
      {...props}
      type={visible ? "text" : "password"}
      endAdornment={
        <button
          type="button"
          onClick={() => setVisible((current) => !current)}
          aria-label={visible ? "sembunyikan password" : "tampilakan password"}
          className="flex h-full w-12 items-center justify-center text-slate-500"
        >
          <Icon size={20} />
        </button>
      }
    />
  );
}

export default PasswordField;
