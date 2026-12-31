"use client";

import type { CustomField } from "@puckeditor/core";
import { imageUploadField } from "@/components/puck/ImageUploadField";

export const partnerLogoField = {
    ...imageUploadField,
    label: "Логотип",
} as CustomField<string>;
