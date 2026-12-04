// Student-facing mission copy. Solutions and teacher guidance live outside this site.
export const BRIEFING = [
  {
    speaker: 'Santa',
    text: 'Thank goodness you are here! I stepped away for hot cocoa and left my computer unlocked. Sour Patch, our naughtiest elf, used my open session to change the North Pole network. The spiritometer has gone quiet, the workshop is struggling, and children cannot reach our website or Christmas List Email. I am hiring you as our network technician. Christmas needs your careful thinking!'
  },
  {
    speaker: 'Santa',
    text: 'You will look after three places: my cabin at home, the toy workshop, and North Pole headquarters. Restore the services we need while protecting private systems and my documents. Keep a short record of what was broken, what you changed, and why it works. And remind me to lock my screen before my next cocoa break!'
  },
  {
    speaker: 'Peppermint',
    text: 'I am Peppermint, your candy cane guide. Start with Map & traffic. Select a request, predict what the current settings will do, and run its traffic test. Then investigate in Devices & VLANs or Access rules. Green means a request succeeded; red means it stopped. A blocked request can be correct! Test, explain, and record each repair to unlock the next mission. I have three hints if you need a nudge. Allow about 65 minutes, including your repair report.'
  }
];

export const MISSIONS = [
  {
    id: 'iot',
    title: 'Bring back the Christmas spirit',
    shortTitle: 'Restore the IoT devices',
    minutes: 10,
    location: 'Santa’s Cabin · Toy Workshop · North Pole HQ',
    brief: 'The cabin spiritometer cannot send its Christmas cheer reading. The cocoa machine cannot report its status, and the workshop’s Jingle security cameras cannot check in. Three devices are failing, so look for something their journeys have in common.',
    objective: 'Restore the IoT devices’ required telemetry connections to the Christmas device hub without giving them unrestricted access to internal systems.',
    targets: ['spiritometer', 'cocoa', 'jingle'],
    concept: 'Devices can have valid IP addresses and still be blocked by a connection rule. A good rule identifies the source, destination, and required service. It grants the access needed for a job.',
    hints: [
      'In Map & traffic, inspect a failed IoT request. Compare the source device, destination, and failure reason. Does the evidence point to its address, its route, or a permission?',
      'The cabin devices belong to IoT VLAN 20 and the workshop cameras belong to IoT VLAN 40. Their destination is the Christmas device hub at headquarters. Open Access rules and inspect the two IoT Connection rules. A matching Block takes priority over Allow.',
      'Edit “Cabin IoT to device hub” and “Workshop IoT to device hub.” Change Action from Block to Allow and keep Rule enabled checked. Preserve source VLAN 20 or 40, destination Christmas device hub, and service Telemetry. Apply each rule, rerun all three IoT tests, and check that private-document requests remain stopped. Adding an Allow while leaving the matching Block enabled will not work.'
    ],
    explainPrompt: 'What stopped the IoT devices from checking in? Name the source networks and service your repair allowed, and explain why an “allow everything” rule would give them too much access.',
    success: 'The spiritometer, cocoa machine, and Jingle cameras can check in again. Their useful connections work while other internal services remain protected.',
    santa: 'The cocoa machine is reporting ready! Thank you for restoring its connection without opening every door in the North Pole.'
  },
  {
    id: 'naughty',
    title: 'Track down the Naughty-or-Nice list',
    shortTitle: 'Recover the file server',
    minutes: 10,
    location: 'North Pole HQ',
    brief: 'The Naughty-or-Nice file server is still switched on, but Sour Patch moved it into the quarantine network. Santa’s normal request no longer reaches the list. Follow the evidence, then put the server back where its job belongs.',
    objective: 'Return the Naughty-or-Nice server to the internal server VLAN with an IP address that fits its subnet.',
    targets: ['naughty'],
    concept: 'A VLAN is a logical network segment; a subnet is an IP address range. This activity uses one /24 subnet per VLAN. Moving a device between those VLANs also requires a suitable, unique IP address.',
    hints: [
      'Run the Naughty-or-Nice test and locate the server on the map. In Devices & VLANs, compare its current VLAN and IP address with the internal server network.',
      'Quarantine VLAN 90 is for isolated devices. The Naughty-or-Nice server belongs in internal VLAN 60 at headquarters, which uses 192.168.60.0/24. Its old 192.168.90.50 address does not fit that subnet.',
      'Open the Naughty-or-Nice device in Devices & VLANs. Set VLAN / subnet to internal VLAN 60 and IP address to 192.168.60.50 if that address is unused. Save the change and rerun the test. Do not change the internal network’s subnet just to accommodate the misplaced address.'
    ],
    explainPrompt: 'Where had Sour Patch moved the server? Record its repaired VLAN and IP address, then explain why changing only the VLAN or only the IP address would leave an inconsistent configuration.',
    success: 'The Naughty-or-Nice server is back on the internal network with a matching address. Santa can reach the list again.',
    santa: 'There it is! A list this important belongs with our protected internal services. Sour Patch will certainly be appearing in it.'
  },
  {
    id: 'badge',
    title: 'Get the toy makers through the door',
    shortTitle: 'Repair badge login',
    minutes: 10,
    location: 'Toy Workshop · North Pole HQ',
    brief: 'The elves are ready for their shift, but the workshop badge terminal cannot reach the login database at headquarters. Sour Patch changed more than one setting. Repair one problem at a time and use the next test result to guide you.',
    objective: 'Put the badge terminal in the workshop staff network and restore its required connection to the badge login database.',
    targets: ['badge'],
    concept: 'A request can fail at several points. A device first needs consistent local network settings; then its routed connection must be permitted. Fixing the first failure may reveal the next one.',
    hints: [
      'Inspect the badge terminal’s IP address and VLAN in Devices & VLANs. Does the address belong to the subnet selected for that device? Compare it with the workshop staff network.',
      'The terminal’s 192.168.30.20 address fits workshop staff VLAN 30, but Sour Patch assigned it to IoT VLAN 40. Correct the VLAN, test again, and read the new result before changing another setting.',
      'Set the badge terminal to workshop staff VLAN 30 and keep its valid 192.168.30.20 address. In Access rules, edit “Staff VLAN to badge database.” Keep source VLAN 30, destination Badge login database, service Badge login, and Action Allow; check Rule enabled and apply. Test both badge-terminal and elf-workstation login. Leave access to other internal services restricted.'
    ],
    explainPrompt: 'Describe both faults in the badge login path. How did testing after the first repair help you find the second, and why did the terminal not need unrestricted access to headquarters?',
    success: 'Workshop badge login reaches its database. The elves can start their shift without receiving broad access to internal systems.',
    santa: 'The toy makers are back at their benches. You followed the evidence through two problems instead of guessing at every setting.'
  },
  {
    id: 'public',
    title: 'Open the Christmas post',
    shortTitle: 'Restore public services',
    minutes: 10,
    location: 'North Pole HQ · Children on the Internet',
    brief: 'Children see a failed website request and their Christmas List Email cannot arrive. Sour Patch moved both public services into the internal server network. They need a place where outside requests are expected and access can be carefully controlled.',
    objective: 'Return the website and email service to the public-services DMZ, give them matching IP addresses, and permit their intended incoming services.',
    targets: ['web', 'email'],
    concept: 'A DMZ is a separate network for services that must accept outside requests. Connection rules allow the intended public services while the internal network remains protected. A private IP address alone does not make a service Internet-accessible.',
    hints: [
      'In Map & traffic, inspect the website and email requests from the Internet. Locate both destination servers. Should public-facing services share the same network as the Naughty-or-Nice list?',
      'Both servers belong in public-services DMZ VLAN 70, using 192.168.70.0/24. After correcting their device settings, inspect Connection rules for incoming HTTPS to the website and SMTP to email.',
      'Move the website and Christmas List Email devices to DMZ VLAN 70. Assign each a different unused address in 192.168.70.0/24; avoid .0, the gateway address, and .255. Confirm the existing Internet-to-website HTTPS and Internet-to-email SMTP rules are enabled and set to Allow. Correct rules can stay as they are. Rerun the public tests and confirm Internet and DMZ devices cannot reach protected internal services. Public address translation is provided by this simulation.'
    ],
    explainPrompt: 'Record the website and email server placements and the incoming services you allowed. Explain how the DMZ helps children contact Santa while keeping internal servers protected.',
    success: 'Children can visit the website and deliver Christmas List Email. The public services are separated from the internal server network.',
    santa: 'The Christmas letters are arriving again! You gave children a proper front door while keeping our private rooms protected.'
  },
  {
    id: 'documents',
    title: 'Keep Sour Patch out of Santa’s edits',
    shortTitle: 'Protect Santa’s documents',
    minutes: 10,
    location: 'Toy Workshop · Santa’s Cabin · North Pole HQ',
    brief: 'Sour Patch gave staff permission to overwrite Santa’s documents and added an exception for his own access. A successful connection is not always good news. Investigate who can reach the document service and what each account is allowed to do there.',
    objective: 'Remove Sour Patch’s unauthorized exception and prevent staff from overwriting Santa’s documents while preserving staff read access and Santa’s ability to write.',
    targets: ['sour', 'documents'],
    concept: 'Connection rules control which network requests can reach a service. Document permissions control what an authenticated account may do with its files. An IP address identifies a network source, not a trustworthy user identity.',
    hints: [
      'Run the document tests and compare each actual result with its expected result. Santa should be able to write, staff should be able to read, and unauthorized writes should fail—even if their packets currently look green.',
      'Open Access rules. Inspect Sour Patch’s exact-IP exception for 192.168.30.66, then inspect Document permissions for staff and Sour Patch’s account. Changing his IP would leave the unsafe rule behind. Changing only a network rule would leave overly powerful file permissions behind.',
      'Edit “Sour Patch’s exact-IP exception” and remove it or uncheck Rule enabled. In Document permissions, set Workshop staff to View and Sour Patch’s account override to Inherit staff. Keep Santa at View and edit and Mrs. Claus at View. Apply, then verify: Santa can edit; staff and Mrs. Claus can view; their unauthorized edits stop; Sour Patch can neither edit nor reach the Christmas device hub.'
    ],
    explainPrompt: 'Which connection exception and document permissions did you repair? Explain why a denied Sour Patch write is a successful security outcome, and why an IP address is not a substitute for an account permission.',
    success: 'Santa can edit his documents, staff retain the read access they need, and unauthorized writes are denied.',
    santa: 'My plans are safe, and my staff can still read what they need. That is the right amount of access for each job.'
  },
  {
    id: 'audit',
    title: 'Sign off the Christmas rescue',
    shortTitle: 'Verify and report',
    minutes: 10,
    location: 'All three sites',
    brief: 'The repairs look promising. Before you hand the network back to Santa, check the whole system. A change that fixes one service can affect another. Your final job is to prove that required connections work and forbidden requests stay blocked.',
    objective: 'Pass the complete service and security checks, finish your repair report, and connect the experience to your own fictional character’s network project.',
    targets: ['spiritometer', 'cocoa', 'jingle', 'naughty', 'badge', 'web', 'email', 'sour', 'documents'],
    concept: 'Verification compares actual behavior with the intended policy. A secure network needs both successful authorized requests and unsuccessful unauthorized requests. A useful handover explains the reasons behind the settings.',
    hints: [
      'Run the full network checks. For each result, read the expected outcome as well as the packet color. Revisit any failed check, including security checks where access should be denied.',
      'Confirm the three IoT devices, Naughty-or-Nice server, badge login, website, email, Santa’s document edits, and staff document reading. Also confirm unauthorized document writes and forbidden access to internal systems are denied.',
      'Use each failed check’s source, destination, and reason to return to Devices & VLANs or Access rules. When all checks match their expected outcomes, open Repair report. Explain what was broken, what you changed, and why for each repair; add your screen-lock lesson and how you would apply the home-plus-two-business layout to your own character project. Export or print your completed report as instructed by your teacher.'
    ],
    explainPrompt: 'Name one request that should succeed and one that should be denied, with a reason for each. Explain how locking Santa’s screen would have prevented this incident. Then describe how you will use a home network and two business sites in your fictional character project, including one useful service and one access restriction.',
    success: 'The intended services work, security checks match policy, and your report explains the repairs. The network is ready for Santa’s handover.',
    santa: 'Christmas has its network back! Thank you for keeping the cabin, workshop, and headquarters working together safely. My next cocoa break begins with locking my screen.'
  }
];

export const GLOSSARY = [
  {
    term: 'IP address',
    text: 'An IPv4 address identifies a network interface, such as 192.168.30.20. Devices on the same subnet need unique addresses. An address does not prove which person is using a device.'
  },
  {
    term: 'Subnet and /24',
    text: 'A subnet is an IP address range. In this activity, /24 means the first three numbers identify the network: 192.168.30.20 belongs to 192.168.30.0/24. The .0 network address and .255 broadcast address are not assigned to devices. The gateway also needs its own address.'
  },
  {
    term: 'VLAN',
    text: 'A virtual LAN creates a separate logical network on switching equipment. VLAN membership and IP addressing are different settings. This activity pairs each VLAN with one /24 subnet, so both settings must agree.'
  },
  {
    term: 'Default gateway',
    text: 'The local router address a device uses to reach another subnet. It must be reachable within the device’s own subnet. Routing provides a path; connection rules can still deny a request on that path.'
  },
  {
    term: 'Switch trunk',
    text: 'A link between network devices that can carry traffic for several VLANs, usually identified by tags. Its allowed-VLAN list controls which VLANs can cross that link. A trunk is different from a routed link between sites.'
  },
  {
    term: 'Connection rule',
    text: 'A rule that allows or denies a request according to details such as its source, destination, and service. In this activity, a matching Block takes priority over Allow; disabled rules are ignored. Reaching a server does not automatically grant permission to edit its files.'
  },
  {
    term: 'Document permission',
    text: 'A permission that controls what an account or group may do with files. Read lets someone view a document; write lets them change it. These permissions are separate from network reachability.'
  },
  {
    term: 'VPN',
    text: 'A virtual private network creates a protected connection over another network. Here it connects the cabin, workshop, and headquarters. A VPN does not automatically allow every device to use every service.'
  },
  {
    term: 'DMZ',
    text: 'A separate network for public-facing services such as a website or incoming email. Carefully scoped rules allow intended public requests and restrict access to internal systems. The simulation provides the public routing and address translation.'
  },
  {
    term: 'Expected denial',
    text: 'A request that should be blocked, such as Sour Patch trying to overwrite Santa’s documents. Red traffic shows a blocked or failed request; the test passes when that denial is the intended outcome. Green traffic can reveal an unwanted permission.'
  },
  {
    term: 'Least privilege',
    text: 'Give a device or account only the access it needs to do its job. For example, a sensor may report to telemetry without gaining permission to read the Naughty-or-Nice list.'
  }
];
