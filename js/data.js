/* Mock data for WorkBridge. All dates are generated relative to "now" so the
   app always looks current. Everything is linked by stable IDs. */
(function () {
  const WB = (window.WB = window.WB || {});

  const CITIES = {
    'Dallas, Texas': [32.7767, -96.797],
    'Plano, Texas': [33.0198, -96.6989],
    'Irving, Texas': [32.814, -96.9489],
    'Richardson, Texas': [32.9483, -96.7299],
    'Garland, Texas': [32.9126, -96.6389],
    'Arlington, Texas': [32.7357, -97.1081],
    'Fort Worth, Texas': [32.7555, -97.3308],
    'Frisco, Texas': [33.1507, -96.8236],
    'Carrollton, Texas': [32.9756, -96.8899],
    'Mesquite, Texas': [32.7668, -96.5992]
  };

  WB.constants = {
    CITIES,
    LOCATIONS: Object.keys(CITIES),
    CATEGORIES: ['Construction', 'Electrical Work', 'Plumbing', 'Cleaning', 'Painting', 'Landscaping', 'Moving', 'General Maintenance', 'Carpentry', 'HVAC', 'Warehouse / Logistics'],
    JOB_TYPES: ['Full-time', 'Part-time', 'Temporary', 'Contract', 'One-time task'],
    PAYMENT_TYPES: ['Hourly', 'Daily', 'Fixed price'],
    EXPERIENCE: ['Entry level', 'Intermediate', 'Expert'],
    WORK_MODES: ['On-site', 'Hybrid', 'Remote'],
    AVAILABILITY: ['Available now', 'Available next week', 'Limited availability', 'Not available'],
    COMPANY_SIZES: ['1–10 employees', '11–25 employees', '26–50 employees', '51–200 employees', '200+ employees'],
    VERIFICATION: ['Verified', 'Pending review', 'Not verified'],
    SKILLS: ['Electrical Work', 'Wiring', 'Lighting Installation', 'Panel Upgrades', 'Construction', 'Framing', 'Drywall', 'General Maintenance', 'Plumbing', 'Pipe Fitting', 'Cleaning', 'Floor Care', 'Painting', 'Surface Prep', 'Landscaping', 'Irrigation', 'Moving', 'Packing', 'Carpentry', 'Finish Carpentry', 'HVAC', 'Refrigeration', 'Warehouse / Logistics', 'Forklift Operation', 'Inventory', 'Blueprint Reading', 'OSHA 10', 'Customer Service']
  };

  function iso(daysAgo, hour, minute) {
    const d = new Date();
    d.setDate(d.getDate() - daysAgo);
    d.setHours(hour == null ? 10 : hour, minute || 0, 0, 0);
    if (d.getTime() > Date.now()) return new Date(Date.now() - ((24 - (hour || 10)) * 60000 + 60000)).toISOString();
    return d.toISOString();
  }
  function hoursAgo(h) { return new Date(Date.now() - h * 3600000).toISOString(); }
  // Keeps "earned this month" figures inside the current calendar month.
  function thisMonth(daysAgo) {
    const d = new Date();
    d.setDate(Math.max(1, d.getDate() - daysAgo));
    d.setHours(0, 5, 0, 0);
    return d.toISOString();
  }
  function day(offset) {
    const d = new Date();
    d.setDate(d.getDate() + offset);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }
  const review = (author, rating, daysAgo, text) => ({ author, rating, date: iso(daysAgo), text });

  /* The sample amounts were written in US dollars. They are converted once to
     rupees and rounded to friendly numbers; a fixed-price contract's last step
     takes the remainder so the steps still add up to the total. */
  const RUPEES_PER_DOLLAR = 83;
  function inr(usd) {
    const v = Number(usd) * RUPEES_PER_DOLLAR;
    const step = v < 5000 ? 10 : v < 50000 ? 50 : 100;
    return Math.round(v / step) * step;
  }
  function toRupees(d) {
    d.workers.forEach((w) => { w.hourlyRate = inr(w.hourlyRate); w.dailyRate = inr(w.dailyRate); });
    d.jobs.forEach((j) => { j.rateMin = inr(j.rateMin); j.rateMax = inr(j.rateMax); });
    d.applications.forEach((a) => { a.proposedRate = inr(a.proposedRate); });
    d.invitations.forEach((i) => { i.rate = inr(i.rate); });
    d.contracts.forEach((k) => {
      k.rate = inr(k.rate);
      k.milestones.forEach((m) => { m.amount = inr(m.amount); });
      if (k.changeRequest && k.changeRequest.proposedRate) k.changeRequest.proposedRate = inr(k.changeRequest.proposedRate);
      if (k.paymentType === 'Fixed price' && k.milestones.length) {
        const others = k.milestones.slice(0, -1).reduce((n, m) => n + m.amount, 0);
        k.milestones[k.milestones.length - 1].amount = k.rate - others;
      }
    });
  }

  WB.seed = function seed() {
    /* ---------------- Contractors ---------------- */
    const contractor = (id, o) => Object.assign({ id, logo: '', website: '', verification: 'Verified', pastProjects: [], reviews: [] }, o);
    const contractors = [
      contractor('c1', {
        company: 'BuildRight Services', contactName: 'Jordan Lee', industry: 'Construction', location: 'Dallas, Texas', size: '26–50 employees', website: 'https://buildright.example.com', rating: 4.8, reviewCount: 64, completedJobs: 112, color: 'indigo',
        description: 'Commercial renovation and tenant improvement contractor serving the Dallas–Fort Worth area.',
        overview: 'BuildRight Services delivers tenant improvements, retail retrofits and light commercial construction. Our site leads run tight schedules, publish scopes up front and approve completed work within two business days.',
        pastProjects: [
          { title: 'Deep Ellum office conversion', year: '2026', summary: '14,000 sq ft warehouse converted into flexible office space.' },
          { title: 'Lakewood retail refresh', year: '2025', summary: 'Lighting, paint and millwork upgrades across six storefronts.' },
          { title: 'Medical suite build-out', year: '2025', summary: 'Eight exam rooms delivered ahead of schedule in an occupied building.' }
        ],
        reviews: [review('Alex Morgan', 5, 12, 'Clear scope, organised site and quick milestone approvals.'), review('Victor Alvarez', 5, 34, 'Safety briefings every morning and pay terms matched the offer.'), review('Maria Gonzalez', 4, 61, 'Good communication. Start time moved once, with notice.')]
      }),
      contractor('c2', {
        company: 'Lone Star Electric Co.', contactName: 'Renee Whitaker', industry: 'Electrical Work', location: 'Irving, Texas', size: '11–25 employees', rating: 4.9, reviewCount: 41, completedJobs: 87, color: 'amber',
        description: 'Licensed electrical contractor for commercial service, panel upgrades and EV charging.',
        overview: 'Family-run electrical contractor handling service calls, panel upgrades and EV charger installs for commercial and multifamily clients.',
        pastProjects: [{ title: 'Las Colinas EV charging bank', year: '2026', summary: '24 Level 2 chargers with new distribution panel.' }, { title: 'School district lighting retrofit', year: '2025', summary: 'LED conversion across four campuses.' }],
        reviews: [review('DeShawn Carter', 5, 22, 'Well-run jobs and the foreman actually answers questions.'), review('Alex Morgan', 5, 8, 'Materials were staged before arrival. Smooth day.')]
      }),
      contractor('c3', {
        company: 'Trinity Property Care', contactName: 'Samuel Ortiz', industry: 'General Maintenance', location: 'Plano, Texas', size: '51–200 employees', rating: 4.5, reviewCount: 93, completedJobs: 240, color: 'teal',
        description: 'Maintenance, turnover cleaning and repairs for multifamily and office properties.',
        overview: 'We manage maintenance and make-ready work for more than 30 properties north of Dallas, with steady recurring assignments for reliable technicians.',
        pastProjects: [{ title: 'Oakview Apartments turnover program', year: '2026', summary: '180 units turned over during peak leasing season.' }],
        reviews: [review('Hannah Kim', 5, 19, 'Consistent hours and a helpful dispatcher.'), review('Linh Tran', 4, 47, 'Fair rates. Work orders could be more detailed.')]
      }),
      contractor('c4', {
        company: 'GreenScape DFW', contactName: 'Nora Fitzgerald', industry: 'Landscaping', location: 'Frisco, Texas', size: '11–25 employees', rating: 4.6, reviewCount: 38, completedJobs: 75, color: 'emerald',
        description: 'Landscape installation, irrigation and seasonal grounds care for HOAs and businesses.',
        overview: 'GreenScape DFW designs and installs drought-aware landscapes and maintains grounds for HOAs and business parks.',
        pastProjects: [{ title: 'Stonebriar median planting', year: '2026', summary: 'Native planting and drip irrigation over 1.2 miles.' }],
        reviews: [review('Sofia Ramirez', 5, 28, 'Crew leads respect the plan and the people.')]
      }),
      contractor('c5', {
        company: 'Metro Move & Haul', contactName: 'Calvin Price', industry: 'Moving', location: 'Garland, Texas', size: '11–25 employees', rating: 4.4, reviewCount: 52, completedJobs: 164, color: 'orange',
        description: 'Office relocations, furniture installs and local hauling.',
        overview: 'Metro Move & Haul plans and runs office relocations, often on evenings and weekends to keep client downtime low.',
        pastProjects: [{ title: 'Uptown law firm relocation', year: '2026', summary: '60 workstations moved over a single weekend.' }],
        reviews: [review('Omar Haddad', 4, 15, 'Busy shifts but well coordinated.')]
      }),
      contractor('c6', {
        company: 'Cedar & Stone Carpentry', contactName: 'Isaac Romero', industry: 'Carpentry', location: 'Richardson, Texas', size: '1–10 employees', rating: 4.7, reviewCount: 17, completedJobs: 31, color: 'rose', verification: 'Not verified',
        description: 'Small shop building custom shelving, cabinetry and trim packages.',
        overview: 'A small carpentry studio focused on custom millwork for homes and independent retailers.',
        pastProjects: [{ title: 'Bookshop built-ins', year: '2026', summary: 'Floor-to-ceiling shelving with a rolling ladder.' }],
        reviews: [review('Marcus Bell', 5, 40, 'Great shop to work with if you care about detail.')]
      }),
      contractor('c7', {
        company: 'Northline HVAC & Mechanical', contactName: 'Dana Petrov', industry: 'HVAC', location: 'Carrollton, Texas', size: '26–50 employees', rating: 4.3, reviewCount: 29, completedJobs: 68, color: 'sky', verification: 'Pending review',
        description: 'Commercial rooftop unit service, installs and preventive maintenance.',
        overview: 'Northline services commercial rooftop units across the north Dallas corridor and trains assistants who want to move into technician roles.',
        pastProjects: [{ title: 'Distribution centre RTU replacement', year: '2025', summary: 'Eleven rooftop units replaced in phases.' }],
        reviews: [review('Priya Nair', 4, 55, 'Solid training and safety gear provided.')]
      }),
      contractor('c8', {
        company: 'Summit Warehouse Partners', contactName: 'Terrence Moore', industry: 'Warehouse / Logistics', location: 'Arlington, Texas', size: '200+ employees', rating: 4.1, reviewCount: 120, completedJobs: 310, color: 'slate',
        description: 'Staffing for fulfilment centres, receiving docks and inventory teams.',
        overview: 'Summit supplies warehouse teams for fulfilment and distribution clients with day, swing and night shifts.',
        pastProjects: [{ title: 'Peak-season fulfilment staffing', year: '2025', summary: '140 associates onboarded in three weeks.' }],
        reviews: [review('Andre Williams', 4, 33, 'Reliable shifts and on-time pay.')]
      })
    ];

    /* ---------------- Workers ---------------- */
    const worker = (id, o) => Object.assign({ id, workHistory: [], portfolio: [], certifications: [], reviews: [], verified: true }, o);
    const workers = [
      worker('w1', {
        name: 'Alex Morgan', title: 'Electrical & Maintenance Technician', location: 'Dallas, Texas', skills: ['Electrical Work', 'Construction', 'General Maintenance'], experienceYears: 7, experienceLevel: 'Intermediate', hourlyRate: 34, dailyRate: 265, availability: 'Available now', preferredPayment: 'Hourly', rating: 4.9, reviewCount: 27, completedJobs: 43, color: 'indigo',
        bio: 'Electrical and general maintenance technician with seven years on commercial sites. Comfortable with lighting retrofits, device replacement, troubleshooting and punch-list work. I show up prepared and document what I finish.',
        workHistory: [{ role: 'Maintenance Technician', company: 'Harbor Point Facilities', period: '2022 – 2025', summary: 'Handled electrical and general repair tickets across five office buildings.' }, { role: 'Electrician Helper', company: 'Voltline Contractors', period: '2019 – 2022', summary: 'Pulled wire, installed fixtures and supported panel upgrades.' }],
        portfolio: [{ title: 'Warehouse LED retrofit', category: 'Electrical Work', description: 'Replaced 96 high-bay fixtures over two weekends.' }],
        certifications: [{ name: 'OSHA 30 Construction', issuer: 'OSHA', year: '2024' }, { name: 'Electrical Apprentice Registration', issuer: 'TDLR', year: '2023' }],
        reviews: [review('BuildRight Services', 5, 12, 'Thorough, punctual and communicated blockers early.'), review('Lone Star Electric Co.', 5, 40, 'Clean terminations and great site manners.')]
      }),
      worker('w2', {
        name: 'Maria Gonzalez', title: 'Commercial Interior Painter', location: 'Irving, Texas', skills: ['Painting', 'Surface Prep', 'Drywall'], experienceYears: 9, experienceLevel: 'Expert', hourlyRate: 29, dailyRate: 225, availability: 'Available next week', preferredPayment: 'Fixed price', rating: 4.8, reviewCount: 35, completedJobs: 58, color: 'rose',
        bio: 'Interior painter specialising in occupied offices and retail. Careful masking, low-odour products and daily clean-up.',
        workHistory: [{ role: 'Lead Painter', company: 'ProCoat Interiors', period: '2020 – 2026', summary: 'Led three-person crews on office repaints.' }],
        portfolio: [{ title: 'Clinic repaint', category: 'Painting', description: 'Low-VOC repaint of 22 rooms outside clinic hours.' }, { title: 'Retail accent walls', category: 'Painting', description: 'Colour-matched feature walls for a boutique chain.' }],
        certifications: [{ name: 'EPA Lead-Safe Renovator', issuer: 'EPA', year: '2023' }],
        reviews: [review('BuildRight Services', 5, 61, 'Flawless finish and zero rework.')]
      }),
      worker('w3', {
        name: 'DeShawn Carter', title: 'Journeyman Electrician', location: 'Arlington, Texas', skills: ['Electrical Work', 'Panel Upgrades', 'Wiring', 'Blueprint Reading'], experienceYears: 11, experienceLevel: 'Expert', hourlyRate: 41, dailyRate: 320, availability: 'Available next week', preferredPayment: 'Hourly', rating: 4.9, reviewCount: 48, completedJobs: 71, color: 'amber',
        bio: 'Texas journeyman electrician focused on commercial service and panel work. Happy to mentor apprentices on site.',
        workHistory: [{ role: 'Journeyman Electrician', company: 'Metroplex Power', period: '2018 – 2026', summary: 'Commercial panel upgrades and tenant fit-outs.' }],
        portfolio: [{ title: '800A service upgrade', category: 'Electrical Work', description: 'Coordinated utility shutdown and swap in one night.' }],
        certifications: [{ name: 'Journeyman Electrician License', issuer: 'TDLR', year: '2018' }],
        reviews: [review('Lone Star Electric Co.', 5, 22, 'Top-tier troubleshooting.')]
      }),
      worker('w4', {
        name: 'Priya Nair', title: 'HVAC Service Technician', location: 'Plano, Texas', skills: ['HVAC', 'Refrigeration', 'General Maintenance'], experienceYears: 6, experienceLevel: 'Intermediate', hourlyRate: 33, dailyRate: 255, availability: 'Limited availability', preferredPayment: 'Hourly', rating: 4.7, reviewCount: 21, completedJobs: 36, color: 'sky',
        bio: 'EPA-certified HVAC technician for rooftop units and split systems. Strong on diagnostics and customer updates.',
        workHistory: [{ role: 'HVAC Technician', company: 'CoolPoint Mechanical', period: '2021 – 2026', summary: 'Preventive maintenance routes and emergency calls.' }],
        portfolio: [{ title: 'Restaurant RTU recovery', category: 'HVAC', description: 'Diagnosed and repaired compressor fault same day.' }],
        certifications: [{ name: 'EPA 608 Universal', issuer: 'EPA', year: '2021' }],
        reviews: [review('Northline HVAC & Mechanical', 5, 55, 'Knows her way around commercial units.')]
      }),
      worker('w5', {
        name: 'Marcus Bell', title: 'Finish Carpenter', location: 'Fort Worth, Texas', skills: ['Carpentry', 'Finish Carpentry', 'Framing', 'Drywall'], experienceYears: 14, experienceLevel: 'Expert', hourlyRate: 36, dailyRate: 285, availability: 'Available now', preferredPayment: 'Daily', rating: 4.8, reviewCount: 39, completedJobs: 66, color: 'orange',
        bio: 'Finish carpenter for trim, doors and built-ins. I bring my own saws and leave a tidy site.',
        workHistory: [{ role: 'Carpenter', company: 'Westside Millworks', period: '2016 – 2026', summary: 'Built-ins, doors and trim packages.' }],
        portfolio: [{ title: 'Library built-ins', category: 'Carpentry', description: 'Painted maple shelving with integrated lighting channel.' }],
        certifications: [{ name: 'NCCER Carpentry Level 3', issuer: 'NCCER', year: '2019' }],
        reviews: [review('Cedar & Stone Carpentry', 5, 40, 'Excellent joinery.')]
      }),
      worker('w6', {
        name: 'Linh Tran', title: 'Commercial Cleaning Lead', location: 'Garland, Texas', skills: ['Cleaning', 'Floor Care', 'Customer Service'], experienceYears: 5, experienceLevel: 'Intermediate', hourlyRate: 22, dailyRate: 170, availability: 'Available now', preferredPayment: 'Hourly', rating: 4.6, reviewCount: 31, completedJobs: 82, color: 'teal',
        bio: 'Turnover and post-construction cleaning lead. I run checklists and send photo confirmation after each unit.',
        workHistory: [{ role: 'Team Lead', company: 'BrightNest Services', period: '2022 – 2026', summary: 'Supervised four cleaners across apartment turnovers.' }],
        portfolio: [{ title: 'Post-construction detail clean', category: 'Cleaning', description: '9,000 sq ft office handed over inspection-ready.' }],
        certifications: [{ name: 'Bloodborne Pathogens', issuer: 'Red Cross', year: '2025' }],
        reviews: [review('Trinity Property Care', 4, 47, 'Dependable and organised.')]
      }),
      worker('w7', {
        name: 'Ethan Brooks', title: 'Residential & Light Commercial Plumber', location: 'Richardson, Texas', skills: ['Plumbing', 'Pipe Fitting', 'General Maintenance'], experienceYears: 8, experienceLevel: 'Intermediate', hourlyRate: 38, dailyRate: 295, availability: 'Limited availability', preferredPayment: 'Fixed price', rating: 4.7, reviewCount: 24, completedJobs: 49, color: 'sky', verified: false,
        bio: 'Fixture replacement, leak repair and rough-in support for small commercial and multifamily jobs.',
        workHistory: [{ role: 'Plumber', company: 'ClearFlow Plumbing', period: '2019 – 2026', summary: 'Service calls and unit renovations.' }],
        portfolio: [{ title: '30-unit fixture swap', category: 'Plumbing', description: 'Replaced vanities and valves with no repeat leaks.' }],
        certifications: [{ name: 'Tradesman Plumber-Limited', issuer: 'TSBPE', year: '2020' }],
        reviews: [review('Trinity Property Care', 5, 73, 'Quick and neat.')]
      }),
      worker('w8', {
        name: 'Sofia Ramirez', title: 'Landscaping & Irrigation Specialist', location: 'Frisco, Texas', skills: ['Landscaping', 'Irrigation'], experienceYears: 4, experienceLevel: 'Intermediate', hourlyRate: 24, dailyRate: 185, availability: 'Available now', preferredPayment: 'Daily', rating: 4.8, reviewCount: 18, completedJobs: 29, color: 'emerald',
        bio: 'Planting, drip irrigation and grounds refresh work. Licensed irrigation technician.',
        workHistory: [{ role: 'Crew Member', company: 'Blue Oak Grounds', period: '2022 – 2026', summary: 'Installs and irrigation repairs.' }],
        portfolio: [{ title: 'Drought-aware courtyard', category: 'Landscaping', description: 'Native planting with a three-zone drip system.' }],
        certifications: [{ name: 'Irrigation Technician', issuer: 'TCEQ', year: '2024' }],
        reviews: [review('GreenScape DFW', 5, 28, 'Great eye for layout.')]
      }),
      worker('w9', {
        name: 'Andre Williams', title: 'Warehouse & Forklift Operator', location: 'Mesquite, Texas', skills: ['Warehouse / Logistics', 'Forklift Operation', 'Inventory'], experienceYears: 3, experienceLevel: 'Entry level', hourlyRate: 21, dailyRate: 165, availability: 'Available now', preferredPayment: 'Hourly', rating: 4.5, reviewCount: 14, completedJobs: 19, color: 'slate',
        bio: 'Certified forklift operator with receiving, picking and cycle count experience.',
        workHistory: [{ role: 'Warehouse Associate', company: 'Eastpoint Fulfilment', period: '2023 – 2026', summary: 'Receiving dock and inventory counts.' }],
        certifications: [{ name: 'Forklift Operator', issuer: 'OSHA-compliant programme', year: '2025' }],
        reviews: [review('Summit Warehouse Partners', 4, 33, 'Always on time.')]
      }),
      worker('w10', {
        name: 'Hannah Kim', title: 'General Maintenance Technician', location: 'Carrollton, Texas', skills: ['General Maintenance', 'Electrical Work', 'Painting', 'Plumbing'], experienceYears: 5, experienceLevel: 'Intermediate', hourlyRate: 28, dailyRate: 215, availability: 'Available next week', preferredPayment: 'Hourly', rating: 4.6, reviewCount: 26, completedJobs: 51, color: 'rose',
        bio: 'Multi-trade maintenance technician for apartments and offices: repairs, fixtures, patch and paint.',
        workHistory: [{ role: 'Maintenance Tech', company: 'Parkline Living', period: '2021 – 2026', summary: 'Work orders for a 320-unit community.' }],
        portfolio: [{ title: 'Make-ready programme', category: 'General Maintenance', description: 'Cut average turnover repair time by two days.' }],
        certifications: [{ name: 'Certificate for Apartment Maintenance Technicians', issuer: 'NAAEI', year: '2023' }],
        reviews: [review('Trinity Property Care', 5, 19, 'Handles anything we send.')]
      }),
      worker('w11', {
        name: 'Victor Alvarez', title: 'Construction Laborer', location: 'Dallas, Texas', skills: ['Construction', 'Framing', 'OSHA 10'], experienceYears: 2, experienceLevel: 'Entry level', hourlyRate: 20, dailyRate: 165, availability: 'Limited availability', preferredPayment: 'Daily', rating: 4.5, reviewCount: 11, completedJobs: 16, color: 'amber', verified: false,
        bio: 'Hard-working site laborer: demolition, material handling, cleanup and framing support.',
        workHistory: [{ role: 'Laborer', company: 'Redline Builders', period: '2024 – 2026', summary: 'Site support on mid-rise projects.' }],
        certifications: [{ name: 'OSHA 10 Construction', issuer: 'OSHA', year: '2024' }],
        reviews: [review('BuildRight Services', 5, 34, 'Takes initiative and works safely.')]
      }),
      worker('w12', {
        name: 'Omar Haddad', title: 'Moving Crew Lead', location: 'Plano, Texas', skills: ['Moving', 'Packing', 'Customer Service'], experienceYears: 6, experienceLevel: 'Intermediate', hourlyRate: 25, dailyRate: 195, availability: 'Not available', preferredPayment: 'Daily', rating: 4.7, reviewCount: 33, completedJobs: 94, color: 'teal',
        bio: 'Crew lead for office and residential moves. Inventory tagging, furniture disassembly and careful handling.',
        workHistory: [{ role: 'Crew Lead', company: 'Swift Relocations', period: '2021 – 2026', summary: 'Planned and ran weekend office moves.' }],
        portfolio: [{ title: 'Studio relocation', category: 'Moving', description: 'Moved fragile equipment with a zero-damage handover.' }],
        reviews: [review('Metro Move & Haul', 5, 15, 'Natural leader.')]
      })
    ];

    /* ---------------- Jobs ---------------- */
    const job = (id, contractorId, o) => Object.assign({
      id, contractorId, status: 'Active', workMode: 'On-site', currency: 'INR', workersNeeded: 1, benefits: '', experienceLevel: 'Intermediate', responsibilities: [], requirements: [], estHours: 40
    }, o);
    const jobs = [
      job('j1', 'c1', { title: 'Electrical Technician — Retail Retrofit', category: 'Electrical Work', location: 'Dallas, Texas', jobType: 'Contract', paymentType: 'Hourly', rateMin: 32, rateMax: 40, workersNeeded: 2, skills: ['Electrical Work', 'Lighting Installation', 'Wiring'], startDate: day(9), deadline: day(6), duration: '6 weeks', schedule: 'Mon–Fri, 7:00 AM – 3:30 PM', postedAt: hoursAgo(5), benefits: 'Paid parking, materials supplied, weekly milestone pay',
        description: 'We need an electrical technician to support a lighting and power retrofit across a 22,000 sq ft retail space. You will install LED fixtures, replace devices, run new circuits to display areas and close out punch-list items with our site lead.',
        responsibilities: ['Install and aim LED fixtures from the approved plan', 'Replace receptacles, switches and occupancy sensors', 'Label panels and update the circuit directory', 'Report blockers to the site lead the same day'],
        requirements: ['3+ years of commercial electrical experience', 'Texas apprentice registration or higher', 'Own hand tools and PPE', 'Comfortable working from a scissor lift'] }),
      job('j2', 'c1', { title: 'Commercial Interior Painting — Two Floors', category: 'Painting', location: 'Dallas, Texas', jobType: 'Contract', paymentType: 'Fixed price', rateMin: 3500, rateMax: 4200, estHours: 120, skills: ['Painting', 'Surface Prep'], startDate: day(14), deadline: day(8), duration: '3 weeks', schedule: 'Evenings and Saturdays', postedAt: iso(4), benefits: 'Paint and consumables provided',
        description: 'Repaint two occupied office floors including walls, door frames and common areas. Work happens after hours with low-odour products.',
        responsibilities: ['Prep, patch and prime surfaces', 'Apply two finish coats', 'Protect furniture and flooring', 'Leave areas ready for staff each morning'],
        requirements: ['Commercial painting experience', 'Able to work evenings', 'References from two recent projects'] }),
      job('j3', 'c1', { title: 'Site Cleanup Crew — Mixed-Use Build', category: 'Construction', location: 'Dallas, Texas', jobType: 'Temporary', paymentType: 'Daily', rateMin: 160, rateMax: 185, workersNeeded: 3, experienceLevel: 'Entry level', skills: ['Construction', 'General Maintenance', 'OSHA 10'], startDate: day(4), deadline: day(3), duration: '5 weeks', schedule: 'Mon–Sat, 6:30 AM – 3:00 PM', postedAt: iso(6),
        description: 'Keep an active mixed-use construction site safe and clear: debris removal, material staging and end-of-day cleanup.',
        responsibilities: ['Remove debris and manage dumpster areas', 'Stage materials for trade crews', 'Maintain clear walkways'],
        requirements: ['OSHA 10 preferred', 'Able to lift 50 lbs', 'Steel-toe boots and reliable transport'] }),
      job('j4', 'c1', { title: 'Drywall & Finish Carpentry Support', category: 'Carpentry', location: 'Richardson, Texas', jobType: 'Part-time', paymentType: 'Hourly', rateMin: 26, rateMax: 32, skills: ['Carpentry', 'Drywall', 'General Maintenance'], startDate: day(7), deadline: day(2), duration: '4 weeks', schedule: 'Tue, Wed, Thu — 8:00 AM – 4:00 PM', postedAt: iso(9),
        description: 'Support our finish crew with drywall repairs, door hardware, base trim and punch-list carpentry on an office tenant improvement.',
        responsibilities: ['Patch and finish drywall', 'Install base trim and door hardware', 'Complete punch-list items'],
        requirements: ['2+ years of finish or maintenance work', 'Basic power tools'] }),
      job('j5', 'c1', { title: 'Warehouse Racking Installation Crew', category: 'Warehouse / Logistics', location: 'Mesquite, Texas', jobType: 'Temporary', paymentType: 'Daily', rateMin: 175, rateMax: 200, workersNeeded: 4, status: 'Draft', skills: ['Warehouse / Logistics', 'Forklift Operation'], startDate: day(30), deadline: day(24), duration: '2 weeks', schedule: 'Mon–Fri, 7:00 AM – 3:30 PM', postedAt: iso(2),
        description: 'Assemble and anchor pallet racking in a new distribution space following the manufacturer layout.',
        responsibilities: ['Assemble uprights and beams', 'Anchor and level racking'], requirements: ['Forklift certification preferred'] }),
      job('j6', 'c1', { title: 'Rooftop & Exterior Lighting Replacement', category: 'Electrical Work', location: 'Dallas, Texas', jobType: 'One-time task', paymentType: 'Fixed price', rateMin: 2000, rateMax: 2400, estHours: 60, status: 'Closed', skills: ['Electrical Work', 'Lighting Installation'], startDate: day(-34), deadline: day(-40), duration: '2 weeks', schedule: 'Weekdays, daytime', postedAt: iso(48),
        description: 'Replace failing exterior and rooftop luminaires with LED equivalents and verify photocell controls.',
        responsibilities: ['Swap luminaires', 'Test controls'], requirements: ['Comfortable with roof access'] }),
      job('j7', 'c2', { title: 'Commercial Maintenance Electrician', category: 'Electrical Work', location: 'Irving, Texas', jobType: 'Full-time', paymentType: 'Hourly', rateMin: 30, rateMax: 38, skills: ['Electrical Work', 'Panel Upgrades', 'General Maintenance'], startDate: day(18), deadline: day(12), duration: 'Ongoing', schedule: 'Mon–Fri, 8:00 AM – 5:00 PM', postedAt: iso(2), benefits: 'Health plan, service van, paid training',
        description: 'Join our service team handling electrical troubleshooting, repairs and small upgrades for commercial accounts.',
        responsibilities: ['Respond to service tickets', 'Diagnose and repair electrical faults', 'Document each visit'], requirements: ['4+ years of experience', 'Valid driver licence', 'Journeyman licence a plus'] }),
      job('j8', 'c2', { title: 'Panel Upgrade & EV Charger Install', category: 'Electrical Work', location: 'Plano, Texas', jobType: 'One-time task', paymentType: 'Fixed price', rateMin: 1400, rateMax: 1600, estHours: 36, status: 'Closed', skills: ['Electrical Work', 'Panel Upgrades'], startDate: day(-10), deadline: day(-16), duration: '2 weeks', schedule: 'Flexible weekdays', postedAt: iso(25),
        description: 'Upgrade a distribution panel and install four Level 2 EV chargers at a small office park.',
        responsibilities: ['Install panel and breakers', 'Mount and commission chargers'], requirements: ['Panel upgrade experience'] }),
      job('j9', 'c3', { title: 'Apartment Turnover Cleaning', category: 'Cleaning', location: 'Plano, Texas', jobType: 'Part-time', paymentType: 'Hourly', rateMin: 18, rateMax: 22, workersNeeded: 4, experienceLevel: 'Entry level', skills: ['Cleaning', 'Floor Care'], startDate: day(3), deadline: day(10), duration: '3 months', schedule: '20–25 hours per week, flexible', postedAt: iso(13), benefits: 'Supplies provided, mileage between sites',
        description: 'Deep clean vacant apartment units between residents, including kitchens, bathrooms and floors.',
        responsibilities: ['Follow the unit checklist', 'Upload completion photos', 'Flag maintenance issues'], requirements: ['Attention to detail', 'Own transport'] }),
      job('j10', 'c3', { title: 'General Maintenance Technician', category: 'General Maintenance', location: 'Richardson, Texas', jobType: 'Full-time', paymentType: 'Hourly', rateMin: 22, rateMax: 27, skills: ['General Maintenance', 'Plumbing', 'Electrical Work'], startDate: day(21), deadline: day(14), duration: 'Ongoing', schedule: 'Mon–Fri with rotating on-call', postedAt: iso(11), benefits: 'Health plan, 10 days PTO',
        description: 'Complete work orders across two residential communities: minor plumbing, electrical device swaps, drywall and appliance checks.',
        responsibilities: ['Close work orders', 'Perform preventive checks', 'Join the on-call rotation'], requirements: ['Multi-trade experience', 'Customer-friendly communication'] }),
      job('j11', 'c4', { title: 'Winter Landscape Refresh Crew', category: 'Landscaping', location: 'Frisco, Texas', jobType: 'Contract', paymentType: 'Daily', rateMin: 170, rateMax: 200, workersNeeded: 3, experienceLevel: 'Entry level', skills: ['Landscaping', 'Irrigation'], startDate: day(12), deadline: day(7), duration: '4 weeks', schedule: 'Mon–Fri, 7:00 AM – 3:00 PM', postedAt: iso(3),
        description: 'Seasonal planting, mulching and irrigation winterisation across business-park grounds.',
        responsibilities: ['Plant and mulch beds', 'Winterise irrigation zones'], requirements: ['Outdoor work experience'] }),
      job('j12', 'c5', { title: 'Weekend Office Relocation Crew', category: 'Moving', location: 'Garland, Texas', jobType: 'One-time task', paymentType: 'Daily', rateMin: 180, rateMax: 210, workersNeeded: 6, experienceLevel: 'Entry level', skills: ['Moving', 'Packing', 'General Maintenance'], startDate: day(10), deadline: day(8), duration: '2 days', schedule: 'Saturday and Sunday, 8:00 AM – 5:00 PM', postedAt: hoursAgo(20), benefits: 'Lunch provided',
        description: 'Move furniture, IT equipment and files for a 40-person office. Includes light furniture reassembly.',
        responsibilities: ['Pack and label items', 'Load and unload safely', 'Reassemble desks'], requirements: ['Able to lift 60 lbs'] }),
      job('j13', 'c6', { title: 'Custom Retail Shelving Build', category: 'Carpentry', location: 'Richardson, Texas', jobType: 'One-time task', paymentType: 'Fixed price', rateMin: 900, rateMax: 1300, estHours: 32, experienceLevel: 'Expert', skills: ['Carpentry', 'Finish Carpentry'], startDate: day(16), deadline: day(11), duration: '1 week', schedule: 'Shop hours, flexible', postedAt: iso(5),
        description: 'Build and install wall shelving and a display counter for an independent retailer from supplied drawings.',
        responsibilities: ['Cut and assemble millwork', 'Install on site'], requirements: ['Portfolio of finish work'] }),
      job('j14', 'c7', { title: 'Rooftop HVAC Maintenance Assistant', category: 'HVAC', location: 'Carrollton, Texas', jobType: 'Temporary', paymentType: 'Hourly', rateMin: 24, rateMax: 30, skills: ['HVAC', 'General Maintenance', 'Electrical Work'], startDate: day(6), deadline: day(4), duration: '8 weeks', schedule: 'Mon–Thu, 6:00 AM – 4:00 PM', postedAt: iso(7),
        description: 'Assist technicians with preventive maintenance on commercial rooftop units: filters, belts, coil cleaning and electrical checks.',
        responsibilities: ['Replace filters and belts', 'Clean coils', 'Record readings'], requirements: ['Comfortable at heights', 'Basic electrical knowledge'] }),
      job('j15', 'c3', { title: 'Plumbing Fixture Replacement — 24 Units', category: 'Plumbing', location: 'Dallas, Texas', jobType: 'Contract', paymentType: 'Fixed price', rateMin: 2800, rateMax: 3400, estHours: 90, skills: ['Plumbing', 'Pipe Fitting', 'General Maintenance'], startDate: day(15), deadline: day(9), duration: '2 weeks', schedule: 'Weekdays, 9:00 AM – 5:00 PM', postedAt: iso(2),
        description: 'Replace faucets, supply valves and toilets across 24 occupied apartment units with minimal resident disruption.',
        responsibilities: ['Replace fixtures', 'Leak test each unit', 'Haul away old fixtures'], requirements: ['Plumbing experience', 'Background check'] })
    ];

    /* ---------------- Applications ---------------- */
    function application(id, workerId, jobId, status, daysAgo, rate, cover, extra) {
      const j = jobs.find((x) => x.id === jobId);
      const history = [{ status: 'Submitted', at: iso(daysAgo, 9, 20) }];
      if (status !== 'Submitted') history.push({ status, at: iso(Math.max(0, daysAgo - 2), 14, 5) });
      return Object.assign({
        id, workerId, jobId, contractorId: j.contractorId, status, proposedRate: rate, rateType: j.paymentType, availability: 'Can start on the posted date', coverMessage: cover,
        experience: workers.find((w) => w.id === workerId).workHistory.map((h) => `${h.role} at ${h.company} (${h.period})`)[0] || '', questions: '',
        shortlisted: ['Shortlisted', 'Discussion', 'Offer Received', 'Accepted'].includes(status),
        createdAt: history[0].at, updatedAt: history[history.length - 1].at, history
      }, extra || {});
    }
    const applications = [
      application('a1', 'w1', 'j7', 'Submitted', 1, 36, 'I have handled electrical service tickets for five office buildings and would like to bring that experience to your service team.'),
      application('a2', 'w1', 'j10', 'Under Review', 5, 26, 'Multi-trade maintenance is most of my week already. I document every work order and keep residents informed.'),
      application('a3', 'w1', 'j3', 'Shortlisted', 5, 180, 'I am OSHA 30 certified and happy to keep your site organised and safe.'),
      application('a4', 'w1', 'j14', 'Discussion', 6, 29, 'Comfortable on rooftops and with basic electrical checks. Available Monday to Thursday.'),
      application('a5', 'w1', 'j9', 'Declined', 12, 22, 'I can cover turnover cleaning alongside minor maintenance fixes.', { rateType: 'Hourly' }),
      application('a6', 'w1', 'j4', 'Offer Received', 5, 30, 'I regularly patch drywall and install hardware as part of my maintenance work.'),
      application('a7', 'w1', 'j6', 'Accepted', 44, 2200, 'I have replaced exterior LED fixtures on several commercial roofs.'),
      application('a8', 'w1', 'j8', 'Accepted', 22, 1500, 'I supported multiple panel upgrades and am ready to handle the charger installs.'),
      application('a9', 'w3', 'j1', 'Under Review', 0, 40, 'Journeyman with retail retrofit experience. I can lead the circuit work and keep the directory accurate.'),
      application('a10', 'w10', 'j1', 'Submitted', 0, 32, 'I handle fixture and device replacement weekly and can start next week.'),
      application('a11', 'w2', 'j2', 'Discussion', 3, 3900, 'I have repainted occupied offices after hours many times. I can include a daily walkthrough with your lead.'),
      application('a12', 'w11', 'j3', 'Accepted', 10, 170, 'I live close to the site and can start early every day.'),
      application('a13', 'w5', 'j4', 'Declined', 7, 36, 'Finish carpentry is my main trade; glad to help close the punch list.'),
      application('a14', 'w9', 'j3', 'Submitted', 2, 175, 'Forklift certified, so I can help move and stage materials as well as clean up.')
    ];
    // Same-day entries get precise, ordered timestamps.
    function retime(id, entries) {
      const a = applications.find((x) => x.id === id);
      a.history = entries.map(([status, at]) => ({ status, at }));
      a.createdAt = a.history[0].at;
      a.updatedAt = a.history[a.history.length - 1].at;
    }
    retime('a9', [['Submitted', hoursAgo(4)], ['Under Review', hoursAgo(1)]]);
    retime('a10', [['Submitted', hoursAgo(3)]]);
    retime('a6', [['Submitted', iso(5, 9, 20)], ['Offer Received', hoursAgo(26)]]);

    /* ---------------- Invitations ---------------- */
    const invitations = [
      { id: 'i1', contractorId: 'c3', workerId: 'w1', jobId: 'j15', rate: 3100, status: 'Pending', createdAt: hoursAgo(6), message: 'Alex, your maintenance reviews stood out. We would like you to quote on the fixture replacement at our Dallas property.' },
      { id: 'i2', contractorId: 'c5', workerId: 'w1', jobId: 'j12', rate: 200, status: 'Pending', createdAt: hoursAgo(10), message: 'We need someone who can reassemble furniture and handle small repairs during the move. Interested?' },
      { id: 'i3', contractorId: 'c4', workerId: 'w1', jobId: 'j11', rate: 180, status: 'Declined', createdAt: iso(3), message: 'We are building a seasonal crew and could use a dependable all-rounder.' },
      { id: 'i4', contractorId: 'c1', workerId: 'w4', jobId: 'j1', rate: 36, status: 'Pending', createdAt: hoursAgo(2), message: 'Priya, we could use your electrical troubleshooting on our retail retrofit. Take a look and let us know.' },
      { id: 'i5', contractorId: 'c1', workerId: 'w5', jobId: 'j4', rate: 32, status: 'Accepted', createdAt: iso(8), applicationId: 'a13', message: 'Marcus, we have finish work in Richardson that suits your background.' }
    ];

    /* ---------------- Contracts ---------------- */
    const ms = (id, title, description, dueDate, amount, status, extra) => Object.assign({ id, title, description, dueDate, amount, status: status || 'Pending' }, extra || {});
    const contracts = [
      {
        id: 'k1', title: 'Panel Upgrade & EV Charger Install', workerId: 'w1', contractorId: 'c2', jobId: 'j8', applicationId: 'a8', status: 'Active', paymentType: 'Fixed price', rate: 1500, startDate: day(-10), endDate: day(9),
        description: 'Panel upgrade and installation of four Level 2 EV chargers at the Plano office park.', scope: 'Replace the distribution panel, run conduit to four parking stalls, mount and commission chargers.', deliverables: ['Upgraded panel with labelled directory', 'Four commissioned chargers', 'Photo record of terminations'], terms: 'Materials supplied by Lone Star Electric. Milestones approved within two business days.',
        milestones: [
          ms('m1', 'Start', 'Site walk, material check and panel shutdown plan.', day(-8), 300, 'Approved', { approvedAt: thisMonth(6), submission: { note: 'Walk-through done and shutdown window confirmed with the tenant.', link: '', at: thisMonth(6) } }),
          ms('m2', 'Half done', 'Panel replaced and conduit run to all stalls.', day(2), 700),
          ms('m3', 'All done', 'Chargers mounted, tested and documented.', day(9), 500)
        ],
        createdAt: iso(14), updatedAt: iso(6), history: [{ at: iso(14), text: 'Offer sent by Lone Star Electric Co.' }, { at: iso(13), text: 'Offer accepted — contract started' }]
      },
      {
        id: 'k2', title: 'Drywall & Finish Carpentry — Richardson TI', workerId: 'w1', contractorId: 'c1', jobId: 'j4', applicationId: 'a6', status: 'Offer Sent', paymentType: 'Hourly', rate: 30, startDate: day(7), endDate: day(35),
        description: 'Part-time finish support on the Richardson office tenant improvement.', scope: 'Drywall patching, base trim, door hardware and punch-list carpentry, three days per week.', deliverables: ['Completed punch list', 'Trim and hardware installed to plan'], terms: 'Up to 24 hours per week. Hours confirmed weekly by the site lead.',
        milestones: [ms('m1', 'Punch list — phase one', 'Drywall repairs and door hardware.', day(20), 1440), ms('m2', 'Punch list — close out', 'Base trim and final walkthrough.', day(35), 1440)],
        createdAt: hoursAgo(26), updatedAt: hoursAgo(26), history: [{ at: hoursAgo(26), text: 'Offer sent by BuildRight Services' }]
      },
      {
        id: 'k3', title: 'Rooftop & Exterior Lighting Replacement', workerId: 'w1', contractorId: 'c1', jobId: 'j6', applicationId: 'a7', status: 'Completed', paymentType: 'Fixed price', rate: 2200, startDate: day(-34), endDate: day(-12),
        description: 'LED replacement of rooftop and exterior luminaires.', scope: 'Remove failed fixtures, install LED equivalents and verify photocell control.', deliverables: ['All fixtures replaced', 'Control test report'], terms: 'Lift rental provided by BuildRight.',
        milestones: [
          ms('m1', 'Start', 'Fixture survey and delivery check.', day(-32), 440, 'Approved', { approvedAt: iso(32) }),
          ms('m2', 'Half done', 'Rooftop fixtures replaced.', day(-22), 880, 'Approved', { approvedAt: thisMonth(18) }),
          ms('m3', 'All done', 'Exterior fixtures and control testing.', day(-12), 880, 'Approved', { approvedAt: thisMonth(12) })
        ],
        createdAt: iso(40), updatedAt: iso(12), completedAt: iso(12), history: [{ at: iso(40), text: 'Offer sent by BuildRight Services' }, { at: iso(38), text: 'Offer accepted — contract started' }, { at: iso(12), text: 'Contract marked completed' }]
      },
      {
        id: 'k4', title: 'Site Cleanup — Mixed-Use Build', workerId: 'w11', contractorId: 'c1', jobId: 'j3', applicationId: 'a12', status: 'Work Submitted', paymentType: 'Daily', rate: 170, startDate: day(-6), endDate: day(24),
        description: 'Daily site cleanup and material staging.', scope: 'Debris removal, dumpster area management and walkway safety.', deliverables: ['Weekly cleanup log', 'Staged material areas'], terms: 'Daily rate confirmed by the site lead.',
        milestones: [
          ms('m1', 'Week one cleanup', 'Initial site clearing and staging zones.', day(0), 850, 'Submitted', { submission: { note: 'Cleared levels 1–3 and set up two staging zones. Cleanup log attached.', link: 'week-one-log.pdf', at: hoursAgo(2) } }),
          ms('m2', 'Weeks two to five', 'Ongoing cleanup through handover.', day(24), 3400)
        ],
        createdAt: iso(8), updatedAt: hoursAgo(2), history: [{ at: iso(8), text: 'Offer sent by BuildRight Services' }, { at: iso(7), text: 'Offer accepted — contract started' }, { at: hoursAgo(2), text: 'Victor submitted “Week one cleanup”' }]
      },
      {
        id: 'k5', title: 'Two-Floor Interior Repaint', workerId: 'w2', contractorId: 'c1', jobId: 'j2', applicationId: 'a11', status: 'Draft', paymentType: 'Fixed price', rate: 3900, startDate: day(14), endDate: day(35),
        description: 'After-hours repaint of two occupied office floors.', scope: 'Surface prep, priming and two finish coats for walls and frames.', deliverables: ['Both floors painted', 'Daily clean handover'], terms: 'Paint supplied by BuildRight.',
        milestones: [ms('m1', 'Start', 'Mockup wall and prep.', day(16), 900), ms('m2', 'Half done', 'Floor one complete.', day(25), 1500), ms('m3', 'All done', 'Floor two and touch-ups.', day(35), 1500)],
        createdAt: iso(0, 7, 45), updatedAt: iso(0, 7, 45), history: [{ at: iso(0, 7, 45), text: 'Draft created' }]
      }
    ];

    /* ---------------- Conversations & messages ---------------- */
    const conversations = [];
    const messages = [];
    let m = 0;
    function convo(id, workerId, contractorId, jobId, links, unread, lines) {
      conversations.push(Object.assign({ id, workerId, contractorId, jobId, unread, createdAt: lines[0][2] }, links));
      lines.forEach(([senderRole, text, at]) => messages.push({ id: `msg${++m}`, conversationId: id, senderRole, text, at }));
    }
    convo('v1', 'w1', 'c1', 'j3', { applicationId: 'a3' }, { worker: 1, contractor: 0 }, [
      ['system', 'Application submitted for Site Cleanup Crew — Mixed-Use Build.', iso(5, 9, 20)],
      ['contractor', 'Hi Alex, thanks for applying. You are on our shortlist. Can you do a 6:30 AM start?', iso(2, 11, 4)],
      ['worker', 'Yes, early starts work well for me.', iso(2, 11, 40)],
      ['contractor', 'Great. We will confirm crew assignments this week.', hoursAgo(5)]
    ]);
    convo('v2', 'w1', 'c7', 'j14', { applicationId: 'a4' }, { worker: 1, contractor: 0 }, [
      ['system', 'Application submitted for Rooftop HVAC Maintenance Assistant.', iso(6, 9, 20)],
      ['contractor', 'Alex, do you have your own fall-protection harness?', iso(3, 8, 12)],
      ['worker', 'I do, inspected last month. I can bring the log.', iso(3, 9, 2)],
      ['contractor', 'Perfect. Would ₹2,320 per hour work for the first two weeks, then ₹2,410 after?', iso(1, 15, 30)]
    ]);
    convo('v3', 'w1', 'c1', 'j4', { applicationId: 'a6', contractId: 'k2' }, { worker: 1, contractor: 0 }, [
      ['contractor', 'Alex, your drywall experience is a good match. Are Tuesday to Thursday still open?', iso(4, 10, 0)],
      ['worker', 'Yes, all three days are open from next week.', iso(4, 10, 22)],
      ['system', 'Offer sent: Drywall & Finish Carpentry — Richardson TI.', hoursAgo(26)],
      ['contractor', 'I sent the offer with two milestones. Review it when you can.', hoursAgo(25)]
    ]);
    convo('v4', 'w1', 'c2', 'j8', { applicationId: 'a8', contractId: 'k1' }, { worker: 0, contractor: 0 }, [
      ['system', 'Offer accepted — contract started.', iso(13, 12, 0)],
      ['contractor', 'Panel delivery is confirmed. Gate code is on the work order.', iso(7, 7, 15)],
      ['worker', 'Got it. I will send photos once the first milestone is done.', iso(7, 7, 48)],
      ['contractor', 'Milestone one approved. Nice work.', iso(6, 16, 10)]
    ]);
    convo('v5', 'w2', 'c1', 'j2', { applicationId: 'a11', contractId: 'k5' }, { worker: 0, contractor: 1 }, [
      ['system', 'Application submitted for Commercial Interior Painting — Two Floors.', iso(3, 9, 20)],
      ['contractor', 'Maria, can you finish both floors in three weeks working evenings?', iso(1, 13, 0)],
      ['worker', 'Yes. With one helper I can finish in three weeks. Could we agree on ₹3,23,700?', hoursAgo(7)]
    ]);
    convo('v6', 'w11', 'c1', 'j3', { applicationId: 'a12', contractId: 'k4' }, { worker: 0, contractor: 1 }, [
      ['system', 'Offer accepted — contract started.', iso(7, 12, 0)],
      ['contractor', 'Please log the staging zones at the end of the week.', iso(4, 6, 50)],
      ['worker', 'Week one is submitted for review, log attached.', hoursAgo(2)]
    ]);
    convo('v7', 'w4', 'c1', 'j1', { invitationId: 'i4' }, { worker: 1, contractor: 0 }, [
      ['system', 'Invitation sent for Electrical Technician — Retail Retrofit.', hoursAgo(2)],
      ['contractor', invitations[3].message, hoursAgo(2)]
    ]);

    /* ---------------- Notifications ---------------- */
    let n = 0;
    const note = (role, userId, type, title, body, link, at, read) => ({ id: `n${++n}`, role, userId, type, title, body, link, createdAt: at, read: !!read });
    const notifications = [
      note('worker', 'w1', 'invitation', 'New invitation', 'Trinity Property Care invited you to Plumbing Fixture Replacement.', '#/worker/invitations', hoursAgo(6)),
      note('worker', 'w1', 'message', 'New message from BuildRight Services', 'Great. We will confirm crew assignments this week.', '#/worker/messages/v1', hoursAgo(5)),
      note('worker', 'w1', 'offer', 'Offer received', 'BuildRight Services sent you an offer for Drywall & Finish Carpentry.', '#/worker/contracts/k2', hoursAgo(26)),
      note('worker', 'w1', 'message', 'New message from Northline HVAC', 'Would ₹2,320 per hour work for the first two weeks?', '#/worker/messages/v2', iso(1, 15, 30)),
      note('worker', 'w1', 'application', 'Application under review', 'Trinity Property Care is reviewing your application.', '#/worker/applications/a2', iso(3), true),
      note('worker', 'w1', 'revision', 'Work approved', 'Start was approved on Panel Upgrade & EV Charger Install.', '#/worker/contracts/k1', iso(6), true),
      note('worker', 'w1', 'completed', 'Contract completed', 'Rooftop & Exterior Lighting Replacement is complete.', '#/worker/contracts/k3', iso(12), true),
      note('contractor', 'c1', 'work', 'Work submitted', 'Victor Alvarez submitted “Week one cleanup” for review.', '#/contractor/contracts/k4', hoursAgo(2)),
      note('contractor', 'c1', 'application', 'New job application', 'Hannah Kim applied to Electrical Technician — Retail Retrofit.', '#/contractor/jobs/j1/applicants', hoursAgo(3)),
      note('contractor', 'c1', 'application', 'New job application', 'DeShawn Carter applied to Electrical Technician — Retail Retrofit.', '#/contractor/jobs/j1/applicants', hoursAgo(4)),
      note('contractor', 'c1', 'message', 'New message from Maria Gonzalez', 'With one helper I can finish in three weeks.', '#/contractor/messages/v5', hoursAgo(7)),
      note('contractor', 'c1', 'accepted', 'Offer accepted', 'Victor Alvarez accepted your site cleanup offer.', '#/contractor/contracts/k4', iso(7), true),
      note('contractor', 'c1', 'completed', 'Contract completed', 'Rooftop & Exterior Lighting Replacement is complete.', '#/contractor/contracts/k3', iso(12), true)
    ];

    toRupees({ workers, jobs, applications, invitations, contracts });
    return {
      version: 2,
      workers, contractors, jobs, applications, invitations, conversations, messages, contracts, notifications,
      savedJobs: { w1: ['j7', 'j15'] },
      settings: { worker: { messages: true, updates: true }, contractor: { messages: true, updates: true } }
    };
  };
})();
