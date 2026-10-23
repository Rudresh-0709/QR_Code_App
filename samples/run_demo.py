"""Demo runner script for Logo QR Card.

Converts any provided logo image into a high-resolution logo-shaped QR code,
verifies its scannability (pyzbar + OpenCV + robustness), and saves output.png.
"""

import sys
import argparse
from pathlib import Path
from PIL import Image

# Add root directory to sys.path so app modules import cleanly
root_dir = Path(__file__).resolve().parent.parent
if str(root_dir) not in sys.path:
    sys.path.insert(0, str(root_dir))

from app.engine.vcard import ContactData, build_vcard
from app.engine.mask import load_image_from_bytes, process_logo_mask
from app.engine.auto_tune import auto_tune_qr
from app.engine.verify import verify_qr_image


def run_pipeline(
    logo_path: Path,
    output_path: Path,
    contact: ContactData,
    shape_strength: float = 1.0,
    version: int = None,
    threshold: int = None,
    invert: bool = False,
    min_resolution: int = 1500,
    module_color: str = "#000000",
    background_color: str = "#FFFFFF",
) -> dict:
    """Run full conversion and verification pipeline on a logo."""
    print(f"\n==================================================")
    print(f"Processing logo: {logo_path.name}")
    print(f"Output target:   {output_path.name}")
    print(f"Contact Name:    {contact.first_name} {contact.last_name}")
    print(f"==================================================")

    # 1. Build vCard
    vcard_str = build_vcard(contact)
    print(f"[1/4] Built vCard 3.0 payload ({len(vcard_str)} bytes):\n" + "\n".join("      " + line for line in vcard_str.strip().splitlines()[:5]) + "\n      ...")

    # 2. Load and mask logo
    raw_bytes = logo_path.read_bytes()
    pil_img = load_image_from_bytes(raw_bytes, filename=logo_path.name)
    print(f"[2/4] Loaded logo image: {pil_img.size} ({pil_img.mode})")

    mask = process_logo_mask(
        image=pil_img,
        threshold=threshold,
        invert=invert,
        use_alpha=True,
    )
    fg_coverage = (mask.sum() / mask.size) * 100
    print(f"      Mask computed: {mask.shape}, foreground coverage: {fg_coverage:.1f}%")

    # 3. Auto-tune and compose
    print(f"[3/4] Generating & auto-tuning QR (requested shape_strength={shape_strength})...")
    result = auto_tune_qr(
        content=vcard_str,
        mask=mask,
        initial_shape_strength=shape_strength,
        version=version,
        min_resolution=min_resolution,
        module_color=module_color,
        background_color=background_color,
    )

    # 4. Save and verify
    output_path.parent.mkdir(parents=True, exist_ok=True)
    result.image.save(output_path, "PNG")
    print(f"[4/4] Saved high-res QR code: {output_path} ({result.image.size[0]}x{result.image.size[1]}px)")

    # Print summary
    ver = result.verification
    params = result.params_used
    print(f"\n--- Verification Report ---")
    print(f"Scannable:         {'PASSED' if ver.scannable else 'FAILED'}")
    print(f"Matches Expected:  {'YES' if ver.matches_expected else 'NO'}")
    print(f"pyzbar Scan:       {'OK' if ver.pyzbar_success else 'FAILED'}")
    print(f"OpenCV Scan:       {'OK' if ver.opencv_success else 'FAILED'}")
    print(f"Parameters Used:   Version {params['version']}, shape_strength: {params['shape_strength']}")
    print(f"Robustness Checks:")
    print(f"  - Scaled to 300px:    {'OK' if ver.robustness.scale_300px else 'FAILED'}")
    print(f"  - Slight Blur:        {'OK' if ver.robustness.slight_blur else 'FAILED'}")
    print(f"  - Slight Rotation:    {'OK' if ver.robustness.slight_rotation else 'FAILED'}")

    return {
        "output_path": str(output_path),
        "scannable": ver.scannable,
        "matches_expected": ver.matches_expected,
        "params_used": params,
        "resolution": result.image.size,
    }


def main():
    parser = argparse.ArgumentParser(description="Logo QR Card Generator Demo")
    parser.add_argument("logo", nargs="?", default=None, help="Path to logo image (PNG, JPG, SVG, WEBP)")
    parser.add_argument("-o", "--output", default="output.png", help="Output PNG path (default: output.png)")
    parser.add_argument("--first-name", default="Sarah", help="First name")
    parser.add_argument("--last-name", default="Connor", help="Last name")
    parser.add_argument("--phone", default="+1-555-0199", help="Phone number")
    parser.add_argument("--email", default="sarah.connor@cyberdyne.org", help="Email address")
    parser.add_argument("--company", default="Resistance Dynamics", help="Company")
    parser.add_argument("--job-title", default="Security Director", help="Job Title")
    parser.add_argument("--website", default="https://resistancedynamics.org", help="Website")
    parser.add_argument("--address", default="100 Tech Blvd, Los Angeles, CA", help="Address")
    parser.add_argument("--shape-strength", type=float, default=1.0, help="Shape strength 0.0 to 1.0 (default: 1.0)")
    parser.add_argument("--version", type=int, default=None, help="QR version (1-40)")
    parser.add_argument("--invert", action="store_true", help="Invert logo mask")
    parser.add_argument("--min-res", type=int, default=1500, help="Min resolution in px (default: 1500)")

    args = parser.parse_args()

    contact = ContactData(
        first_name=args.first_name,
        last_name=args.last_name,
        phone=args.phone,
        email=args.email,
        company=args.company,
        job_title=args.job_title,
        website=args.website,
        address=args.address,
    )

    samples_dir = Path(__file__).resolve().parent
    if args.logo:
        # Run on the user-specified logo
        logo_path = Path(args.logo)
        if not logo_path.exists():
            print(f"Error: Logo file not found: {logo_path}", file=sys.stderr)
            sys.exit(1)
        res = run_pipeline(
            logo_path=logo_path,
            output_path=Path(args.output),
            contact=contact,
            shape_strength=args.shape_strength,
            version=args.version,
            invert=args.invert,
            min_resolution=args.min_res,
        )
        if not res["scannable"]:
            sys.exit(1)
    else:
        # Run standard demo on both required logos: lotus.png and letter_z.png
        lotus_path = samples_dir / "lotus.png"
        z_path = samples_dir / "letter_z.png"
        output_lotus = samples_dir / "output_lotus.png"
        output_z = samples_dir / "output_z.png"
        output_default = Path("output.png")

        print("No logo specified. Running dual acceptance verification on lotus.png and letter_z.png...")

        res_lotus = run_pipeline(
            logo_path=lotus_path,
            output_path=output_lotus,
            contact=contact,
            shape_strength=1.0,
            min_resolution=args.min_res,
        )

        contact_z = ContactData(
            first_name="Zachary",
            last_name="Zane",
            phone="+1-555-0842",
            email="zachary@z-industries.com",
            company="Zeta Innovations",
            job_title="Principal Architect",
            website="https://zeta-innovations.io",
            address="77 Zero Way, Austin, TX",
        )

        res_z = run_pipeline(
            logo_path=z_path,
            output_path=output_z,
            contact=contact_z,
            shape_strength=1.0,
            min_resolution=args.min_res,
        )

        # Also write output.png from lotus for default deliverable
        output_lotus_img = Image.open(output_lotus)
        output_lotus_img.save(output_default, "PNG")
        print(f"\nCopied {output_lotus.name} to {output_default.resolve()}")

        all_ok = res_lotus["scannable"] and res_lotus["matches_expected"] and res_z["scannable"] and res_z["matches_expected"]
        if all_ok:
            print("\n>>> ACCEPTANCE TEST PASSED: Both Lotus and Letter 'Z' decoded to exact vCard text! <<<")
        else:
            print("\n>>> ACCEPTANCE TEST FAILED! <<<", file=sys.stderr)
            sys.exit(1)


if __name__ == "__main__":
    main()
