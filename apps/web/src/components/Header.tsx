"use client";

import {
  Disclosure,
  DisclosureButton,
  DisclosurePanel,
} from "@headlessui/react";
import { Bars3Icon, XMarkIcon } from "@heroicons/react/24/outline";
import { useUser } from "@clerk/nextjs";
import Link from "next/link";
import Logo from "./common/Logo";
import { UserNav } from "./common/UserNav";
import { OrbitCommandPaletteButton } from "./command/OrbitCommandPalette";
import { usePathname } from "next/navigation";

export default function Header() {
  const { user } = useUser();
  const pathname = usePathname();
  const isHome = pathname === "/";

  const navigation = isHome
    ? [
        { name: "Overview", href: "#overview" },
        { name: "Workflow", href: "#workflow" },
        { name: "Proof", href: "#proof" },
      ]
    : [
        { name: "Home", href: "/" },
        { name: "Today", href: "/today" },
        { name: "Timeline", href: "/timeline" },
        { name: "People", href: "/people" },
        { name: "Notes", href: "/notes" },
      ];

  return (
    <Disclosure as="nav" className="sticky top-0 z-50 border-b border-white/40 bg-transparent">
      {({ open }) => (
        <>
          <div className="container py-4">
            <div className="glass-panel flex min-h-18 items-center justify-between rounded-full border border-white/60 px-4 py-3 shadow-[0_14px_40px_rgba(17,32,51,0.08)] sm:px-6">
              <Logo />

              <div className="hidden items-center gap-8 lg:flex">
                {navigation.map((item) => (
                  <Link
                    key={item.name}
                    href={item.href}
                    className="font-montserrat text-sm uppercase tracking-[0.24em] text-ink/62 transition hover:text-ink"
                  >
                    {item.name}
                  </Link>
                ))}
                <OrbitCommandPaletteButton />
              </div>

              <div className="hidden items-center gap-3 lg:flex">
                {user ? (
                  <>
                    <Link
                      href="/today"
                      className="rounded-full bg-ink px-5 py-3 font-montserrat text-sm font-medium text-white transition hover:bg-teal"
                    >
                      Open workspace
                    </Link>
                    <UserNav
                      image={user.imageUrl}
                      name={user.fullName ?? "Account"}
                      email={user.primaryEmailAddress?.emailAddress ?? ""}
                    />
                  </>
                ) : (
                  <>
                    <Link
                      href="/notes"
                      className="rounded-full border border-ink/15 px-5 py-3 font-montserrat text-sm font-medium text-ink transition hover:border-ink/35"
                    >
                      Sign in
                    </Link>
                    <Link
                      href="/notes"
                      className="rounded-full bg-coral px-5 py-3 font-montserrat text-sm font-medium text-white transition hover:bg-teal"
                    >
                      Start taking notes
                    </Link>
                  </>
                )}
              </div>

              <div className="ml-auto flex items-center gap-2 lg:hidden">
                <OrbitCommandPaletteButton />
                <DisclosureButton className="inline-flex h-11 w-11 items-center justify-center rounded-full border border-ink/10 bg-white/80 text-ink">
                  <span className="sr-only">Toggle menu</span>
                  {open ? (
                    <XMarkIcon className="h-6 w-6" aria-hidden="true" />
                  ) : (
                    <Bars3Icon className="h-6 w-6" aria-hidden="true" />
                  )}
                </DisclosureButton>
              </div>
            </div>
          </div>

          <DisclosurePanel className="container pb-4 lg:hidden">
            <div className="glass-panel space-y-4 rounded-[28px] border border-white/60 px-5 py-5 shadow-[0_14px_40px_rgba(17,32,51,0.08)]">
              {navigation.map((item) => (
                <DisclosureButton
                  key={item.name}
                  as={Link}
                  href={item.href}
                  className="block font-montserrat text-sm uppercase tracking-[0.24em] text-ink/70"
                >
                  {item.name}
                </DisclosureButton>
              ))}

              <div className="flex flex-col gap-3 pt-2">
                {user ? (
                    <DisclosureButton
                    as={Link}
                    href="/today"
                    className="rounded-full bg-ink px-5 py-3 text-center font-montserrat text-sm font-medium text-white"
                  >
                    Open workspace
                  </DisclosureButton>
                ) : (
                  <>
                    <DisclosureButton
                      as={Link}
                      href="/notes"
                      className="rounded-full border border-ink/15 px-5 py-3 text-center font-montserrat text-sm font-medium text-ink"
                    >
                      Sign in
                    </DisclosureButton>
                    <DisclosureButton
                      as={Link}
                      href="/notes"
                      className="rounded-full bg-coral px-5 py-3 text-center font-montserrat text-sm font-medium text-white"
                    >
                      Start taking notes
                    </DisclosureButton>
                  </>
                )}
              </div>
            </div>
          </DisclosurePanel>
        </>
      )}
    </Disclosure>
  );
}
