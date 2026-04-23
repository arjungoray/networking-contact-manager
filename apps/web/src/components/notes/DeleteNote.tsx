"use client";

import { Fragment, useRef, useState } from "react";
import { Dialog, Transition } from "@headlessui/react";
import { Trash2, TriangleAlert } from "lucide-react";

export default function DeleteNote({
  deleteAction,
}: {
  deleteAction: () => Promise<unknown> | unknown;
}) {
  const [open, setOpen] = useState(false);
  const cancelButtonRef = useRef(null);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="inline-flex h-11 w-11 items-center justify-center rounded-full border border-ink/10 bg-white text-ink transition hover:border-coral/40 hover:text-coral"
      >
        <Trash2 className="h-4 w-4" />
      </button>

      <Transition.Root show={open} as={Fragment}>
        <Dialog
          as="div"
          className="relative z-10"
          initialFocus={cancelButtonRef}
          onClose={setOpen}
        >
          <Transition.Child
            as={Fragment}
            enter="ease-out duration-300"
            enterFrom="opacity-0"
            enterTo="opacity-100"
            leave="ease-in duration-200"
            leaveFrom="opacity-100"
            leaveTo="opacity-0"
          >
            <div className="fixed inset-0 bg-[rgba(17,32,51,0.45)] transition-opacity" />
          </Transition.Child>

          <div className="fixed inset-0 z-10 overflow-y-auto p-4">
            <div className="flex min-h-full items-center justify-center">
              <Transition.Child
                as={Fragment}
                enter="ease-out duration-300"
                enterFrom="opacity-0 translate-y-4 sm:translate-y-0 sm:scale-95"
                enterTo="opacity-100 translate-y-0 sm:scale-100"
                leave="ease-in duration-200"
                leaveFrom="opacity-100 translate-y-0 sm:scale-100"
                leaveTo="opacity-0 translate-y-4 sm:translate-y-0 sm:scale-95"
              >
                <Dialog.Panel className="w-full max-w-lg overflow-hidden rounded-[30px] border border-white/60 bg-[#fff8ef] shadow-[0_30px_90px_rgba(17,32,51,0.16)]">
                  <div className="px-6 py-7">
                    <div className="flex items-start gap-4">
                      <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-coral/12 text-coral">
                        <TriangleAlert className="h-6 w-6" />
                      </div>
                      <div>
                        <Dialog.Title className="font-montserrat text-2xl font-semibold tracking-[-0.05em] text-ink">
                          Delete note
                        </Dialog.Title>
                        <p className="mt-3 font-inter text-base leading-8 text-ink/68">
                          This removes the note permanently, including its AI summary if one exists.
                        </p>
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-col gap-3 border-t border-line px-6 py-5 sm:flex-row sm:justify-end">
                    <button
                      type="button"
                      className="rounded-full border border-ink/12 px-5 py-3 font-montserrat text-sm font-medium text-ink"
                      onClick={() => setOpen(false)}
                      ref={cancelButtonRef}
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      className="rounded-full bg-coral px-5 py-3 font-montserrat text-sm font-medium text-white transition hover:bg-[#c66146]"
                      onClick={() => {
                        deleteAction();
                        setOpen(false);
                      }}
                    >
                      Delete note
                    </button>
                  </div>
                </Dialog.Panel>
              </Transition.Child>
            </div>
          </div>
        </Dialog>
      </Transition.Root>
    </>
  );
}
