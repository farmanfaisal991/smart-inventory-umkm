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
          aria-label={visible ? "Sembunyikan password" : "Tampilkan password"}
          className="flex h-full w-11 items-center justify-center text-stone-400 hover:text-stone-700"
        >
          <Icon size={18} />
        </button>
      }
    />
  );
}

export default PasswordField;
