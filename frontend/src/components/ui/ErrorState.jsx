import { getErrorMessage } from "../../utils/apiErrors";
import Alert from "./Alert";
import Button from "./Button";

function ErrorState({ error, onRetry, retrying = false }) {
  return (
    <div className="space-y-3">
      <Alert type="error">{getErrorMessage(error)}</Alert>

      <div className="sm:w-40">
        <Button
          variant="secondary"
          loading={retrying}
          onClick={() => onRetry()}
        >
          Coba lagi
        </Button>
      </div>
    </div>
  );
}

export default ErrorState;
