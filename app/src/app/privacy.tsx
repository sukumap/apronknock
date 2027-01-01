import { Draft } from '../components/Draft'

export default function Privacy() {
  return <Draft title="Privacy" parts={[
    ['What we keep', 'Your name, email, town and ZIP code, and your visits, messages and reviews. For clients also the street address, notes about getting in, and any allergies you give with a request. For cooks also the profile, photos, food certificate and the outcome and date of the background check, not what it contained.'],
    ['Who sees it', 'Clients and cooks see each other’s first name and last initial. A cook sees your allergies with your request, and your street address only from booking until the visit is over. Our team can read reports and see what it needs to approve cooks. Reviews are public.'],
    ['Arriving and leaving', 'When a cook taps “on my way”, “check in” or “check out”, we keep the time. The client, the cook and our team see it. We never follow where a phone is.'],
    ['ZIP codes and weather', 'We work out how far apart a client and a cook are from the middle of their ZIP codes. Clients see the miles, not the cook’s ZIP code. To show a cook the weather, we ask the National Weather Service about the middle of the client’s ZIP code, without saying who it is for.'],
    ['Invitations', 'If you join with a friend’s link, we remember that. Your friend sees how many people joined, not who.'],
    ['Payments', 'Payments are in practice mode. We never store card numbers.'],
    ['The waitlist', 'If you join the waitlist we keep your email, town and state, and use them only to write to you when there are cooks near you. You can take yourself off on the same page.'],
    ['What you can do', 'Turn email alerts off, or make us forget your saved allergies, on your account page. You can also delete your account there. That removes your name, email, address and allergies. The other person keeps the messages from your visits.'],
  ]} />
}
