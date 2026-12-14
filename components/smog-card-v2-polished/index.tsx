import { Photo } from "../smog-card/photo";

export default function SmogCardPolished() {
  return (
    <div className="flex w-60 max-w-full flex-col items-start gap-4 rounded-3xl border border-[#303030] bg-[#1b1b1b] p-4 font-(family-name:--pg-face-instrument-sans)">
      <Photo className="size-14 rounded-full border border-[#ffffff] shadow-[0_0_0_1px_#946632]" />
      <div className="flex w-full flex-col gap-1">
        <h3 className="text-[1.375rem]/7 font-medium text-[#ffffff]">smog</h3>
        <p className="text-[1rem]/6 text-[#ffffffbf]">smog is a funny tuxedo cat</p>
      </div>
      <button
        type="button"
        className="inline-flex max-w-full items-center justify-center border border-transparent text-center focus-visible:outline-2 focus-visible:outline-offset-2 rounded-lg bg-[#946632] px-[15px] py-[7px] text-[1rem]/5 font-medium text-[#ffffff] outline-[#ffffff]"
      >
        give him scratches
      </button>
    </div>
  );
}
