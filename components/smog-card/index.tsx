import { Photo } from "./photo";

export default function SmogCard() {
  return (
    <div className="flex w-48.5 max-w-full flex-col items-start gap-4 rounded-3xl border border-[#303030] bg-linear-[140deg,#1b1b1b_4%,#282828_96%] p-3 font-(family-name:--pg-face-instrument-sans)">
      <Photo className="size-14 rounded-full border border-[#ffffff] shadow-[0_0_0_1px_#f6aa52]" />
      <div className="flex w-full flex-col gap-[3px]">
        <h3 className="text-[1.375rem]/[1.6875rem] font-bold text-[#ffffff]">smog</h3>
        <p className="text-[1rem]/5 text-[#ffffffbf]">smog is a funny tuxedo cat</p>
      </div>
      <button
        type="button"
        className="inline-flex max-w-full items-center justify-center border border-transparent text-center focus-visible:outline-2 focus-visible:outline-offset-2 rounded-xl bg-[#a27139] px-[5px] py-[7px] text-[1rem]/5 font-medium text-[#ffffff] outline-[#ffffff]"
      >
        give him scratches
      </button>
    </div>
  );
}
