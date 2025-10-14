interface CheckoutModalProps {
    isOpen: boolean;
    onClose: () => void;
    bookingId: number;
    roomCount: number;
    router: any;
}

function CheckoutModal({ isOpen, onClose, bookingId, roomCount, router }: CheckoutModalProps) {
    if (!isOpen) return null;

    const handleIndividualCheckout = () => {
        router.push(`/dashboards/checkout/individual?id=${bookingId}`);
        onClose();
    };

    const handleCompleteCheckout = () => {
        router.push(`/dashboards/checkout/details?id=${bookingId}`);
        onClose();
    };

    const handleBackdropClick = (e: React.MouseEvent<HTMLDivElement>) => {
        if (e.target === e.currentTarget) {
            onClose();
        }
    };

    return (
        <div
            className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4"
            onClick={handleBackdropClick}
        >
            <div className="bg-white rounded-lg shadow-xl max-w-md w-full mx-auto">
                {/* Modal Header */}
                <div className="px-6 py-4 border-b border-gray-200">
                    <h2 className="text-xl font-semibold text-gray-800">Select Checkout Option</h2>
                </div>

                {/* Modal Content */}
                <div className="p-6 space-y-4">
                    <button
                        onClick={handleIndividualCheckout}
                        className="w-full p-4 border-2 border-blue-200 rounded-lg hover:border-blue-500 hover:bg-blue-50 transition-all duration-200 text-left focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-opacity-50"
                    >
                        <div className="flex items-center justify-between">
                            <div>
                                <h3 className="font-semibold text-gray-800">Individual Room Checkout</h3>
                                <p className="text-sm text-gray-600 mt-1">Checkout specific rooms separately</p>
                            </div>
                            <span className="text-2xl">🚪</span>
                        </div>
                    </button>

                    <button
                        onClick={handleCompleteCheckout}
                        className="w-full p-4 border-2 border-green-200 rounded-lg hover:border-green-500 hover:bg-green-50 transition-all duration-200 text-left focus:outline-none focus:ring-2 focus:ring-green-500 focus:ring-opacity-50"
                    >
                        <div className="flex items-center justify-between">
                            <div>
                                <h3 className="font-semibold text-gray-800">Complete Checkout</h3>
                                <p className="text-sm text-gray-600 mt-1">Checkout all {roomCount} rooms together</p>
                            </div>
                            <span className="text-2xl">✅</span>
                        </div>
                    </button>
                </div>

                {/* Modal Footer */}
                <div className="px-6 py-4 border-t border-gray-200 bg-gray-50 rounded-b-lg">
                    <button
                        onClick={onClose}
                        className="px-4 py-2 text-gray-600 hover:text-gray-800 transition-colors duration-200 focus:outline-none focus:ring-2 focus:ring-gray-500 focus:ring-opacity-50 rounded"
                    >
                        Cancel
                    </button>
                </div>
            </div>
        </div>
    );
}

export default CheckoutModal;
