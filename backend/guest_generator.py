import random
from faker import Faker
from sqlalchemy.orm import Session
from models import Guest

fake = Faker("en_IN")  # Indian names

AGE_GROUPS = ["child", "adult", "senior"]
ACCESSIBILITY = ["none", "none", "none", "none", "wheelchair", "hearing", "vision"]
COMFORT = ["any", "front", "middle", "back", "aisle"]
DIETARY = ["none", "none", "veg", "non-veg", "jain", "vegan"]
RSVP = ["confirmed", "confirmed", "confirmed", "pending", "declined"]

def generate_guests(db: Session, count: int = 400):
    """Generate realistic synthetic guests with family clusters"""
    
    # Clear existing
    db.query(Guest).delete()
    db.commit()

    guests = []
    family_counter = 1

    while len(guests) < count:
        family_size = random.choices([1, 2, 3, 4, 5], weights=[25, 30, 25, 15, 5])[0]
        family_id = f"FAM{family_counter:03d}"
        family_counter += 1

        for i in range(family_size):
            if len(guests) >= count:
                break

            age = random.choices(AGE_GROUPS, weights=[15, 65, 20])[0]
            
            guest = Guest(
                name=fake.name(),
                email=fake.unique.email(),
                phone=fake.phone_number(),
                family_id=family_id,
                age_group=age,
                accessibility=random.choice(ACCESSIBILITY),
                comfort_pref=random.choice(COMFORT),
                dietary=random.choice(DIETARY),
                rsvp_status=random.choice(RSVP),
                checked_in=False,
                notes=None
            )
            guests.append(guest)

    db.add_all(guests)
    db.commit()
    print(f"✅ Generated {len(guests)} guests across {family_counter-1} families")
    return len(guests)