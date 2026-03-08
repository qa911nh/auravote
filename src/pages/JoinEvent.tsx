import { Navigate } from "react-router-dom";

// Redirect /join to home page which now handles joining
const JoinEvent = () => <Navigate to="/" replace />;

export default JoinEvent;
