export default function PrivacyPage() {
  return (
    <div className="mx-auto max-w-3xl space-y-5 px-4 py-12 text-sm leading-relaxed text-stone-300 sm:px-6">
      <h1 className="text-3xl font-black text-[#faf8f5]">Privacy Policy</h1>
      <p>
        StreamSphere collects only the synthetic account, device fingerprint, and playback progress records necessary
        to deliver personalized recommendations, enforce concurrent device limits, and maintain watch history.
      </p>
      <p>
        Playback tokens are short-lived and cryptographically signed. Payment transactions operate strictly in sandbox
        mode without storing real financial credentials.
      </p>
    </div>
  );
}
