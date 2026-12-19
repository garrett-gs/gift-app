import Link from "next/link";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Privacy Policy",
  description: "What GIFT collects, who can see it, and how to have it deleted.",
};

const sections: { title: string; items: string[] }[] = [
  {
    title: "What GIFT stores",
    items: [
      "Account: your name, email address and password. Passwords are stored in scrambled (hashed) form by our login provider.",
      "Profile, if you choose to add it: photo, phone number, birthday, anniversary, other special dates, bio, likes and dislikes.",
      "Registries: the lists and items you add, including links, prices, notes, photos and stores.",
      "Activity: the registries you follow, the people and registries you heart, the gifts you mark as bought, and invitations you send.",
      "Contacts, only if you use Find Friends to sync them: the email addresses and phone numbers you provide, so we can match them with people on GIFT.",
    ],
  },
  {
    title: "Who can see it",
    items: [
      "Only you can see your full email address, full phone number, anniversary and special dates.",
      "Your birthday, bio, likes and dislikes are visible to people you're connected with: anyone who follows one of your registries, or whose registry you follow.",
      "Anyone signed in to GIFT can find you by name. They see your name, photo, the last 4 digits of your phone number, and the titles of your Public registries. Someone who already has your email address or phone number can also use it to find you.",
      "Registries and their items are visible to you and the people who follow them. If you mark a registry Public, anyone signed in to GIFT can see it and follow it.",
      "When you mark a gift as bought, other followers of that registry can see it. The registry's owner is not shown who bought what.",
      "Photos you upload are stored at web addresses that anyone with the exact link can open.",
    ],
  },
  {
    title: "Camera, photos and location",
    items: [
      "The camera is used to scan barcodes and take photos, and only with your permission.",
      "Location is used, with your permission, to find stores near you. Your position is not saved to your account. If you pick a store for an item, that store's location is saved with the item.",
    ],
  },
  {
    title: "Services that help run GIFT",
    items: [
      "Supabase stores accounts, registries and photos, and handles sign-in.",
      "Vercel hosts the website and keeps routine technical logs, such as IP addresses.",
      "Firecrawl receives product links you add, to look up the name, price and picture.",
      "Anthropic receives photos you upload for identification, to suggest product details.",
      "UPCitemdb, Open Food Facts and Open Beauty Facts receive barcode numbers you scan.",
      "OpenStreetMap services receive your location when you search for nearby stores, and store addresses you enter.",
    ],
  },
  {
    title: "What we don't do",
    items: [
      "We don't sell your information.",
      "We don't show ads or track you across other apps and websites.",
    ],
  },
  {
    title: "Deleting your information",
    items: [
      "You can edit your profile and remove your registries and items in the app at any time.",
      "To have your account and everything in it deleted, contact us and we'll remove it.",
    ],
  },
  {
    title: "Contact",
    items: [
      "Use the feedback email shown for GIFT in TestFlight, or reply to the person who invited you to GIFT.",
    ],
  },
];

export default function PrivacyPage() {
  return (
    <main className="min-h-screen px-5 py-10">
      <div className="mx-auto max-w-2xl">
        <Link href="/" className="text-sm font-bold">
          GIFT
        </Link>
        <h1 className="mt-6 text-3xl font-bold">Privacy Policy</h1>
        <p className="mt-2 text-sm text-muted-foreground">Last updated December 19, 2026</p>
        <p className="mt-6 leading-relaxed">
          GIFT is a gift registry for family and friends. This page explains what
          information it keeps, who can see it, and how to have it removed.
        </p>
        {sections.map((section) => (
          <section key={section.title} className="mt-8">
            <h2 className="text-xl font-semibold">{section.title}</h2>
            <ul className="mt-3 list-disc space-y-2 pl-5 leading-relaxed">
              {section.items.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          </section>
        ))}
        <p className="mt-10 text-sm text-muted-foreground">
          If this policy changes, we&apos;ll update this page and the date at the top.
        </p>
      </div>
    </main>
  );
}
