import { TrackForm } from "./TrackForm";

export const metadata = { title: "Track your order", description: "Check the status of your Soundistilled order." };

export default function TrackPage() {
  return (
    <>
      <div className="store-page-head">
        <h1>Track your order</h1>
        <p>Enter your order number and the email you used at checkout.</p>
      </div>
      <TrackForm />
    </>
  );
}
