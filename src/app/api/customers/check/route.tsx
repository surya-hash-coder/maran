import { prisma } from "@/libs/prisma";
import { withLogger } from "@/libs/withlogger";
import { NextRequest, NextResponse } from "next/server";

export const POST = withLogger(async (req: NextRequest) => {
    try {
        const { phone } = await req.json();
        if (!phone) {
            return NextResponse.json(
                { message: 'Phone number is required' },
                { status: 400 }
            );
        }
        const customer = await prisma.customer.findUnique({
            where: { phoneNumber: phone }
        });

        if (!customer) {
            return NextResponse.json(
                { message: 'Customer not found', status: false },
                { status: 200 }
            );
        }
        return NextResponse.json(
            { message: 'Customer found', customer, status: true },
            { status: 200 }
        );

    } catch (error: any) {
        console.error('Error in customer check:', error);
        throw error;

    }
}
)
