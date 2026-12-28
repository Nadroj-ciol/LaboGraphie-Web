import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "@/components/ui/select";
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from "@/components/ui/table";
import { useAuth } from "@/hooks/useAuth";
import { useDeleteServiceInquiry, useServiceInquiries, useUpdateServiceInquiry } from "@/hooks/useServiceInquiries";
import { format } from "date-fns";
import { fr } from "date-fns/locale";
import { MessageSquare, Phone, Trash2, User } from "lucide-react";
import {
    AlertDialog,
    AlertDialogAction,
    AlertDialogCancel,
    AlertDialogContent,
    AlertDialogDescription,
    AlertDialogFooter,
    AlertDialogHeader,
    AlertDialogTitle,
    AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { useState } from "react";

const getStatusBadge = (status: string) => {
    switch (status) {
        case "new":
            return <Badge className="bg-blue-500">Nouveau</Badge>;
        case "contacted":
            return <Badge className="bg-yellow-500">Contacté</Badge>;
        case "resolved":
            return <Badge className="bg-green-500">Résolu</Badge>;
        case "closed":
            return <Badge variant="secondary">Fermé</Badge>;
        default:
            return <Badge variant="outline">{status}</Badge>;
    }
};

export default function DashboardServiceInquiries() {
    const { hasPermission } = useAuth();
    const canWrite = hasPermission("inquiries_write");
    const { data: inquiries, isLoading } = useServiceInquiries();
    const updateInquiry = useUpdateServiceInquiry();
    const deleteInquiry = useDeleteServiceInquiry();
    const [selectedInquiry, setSelectedInquiry] = useState<string | null>(null);

    const handleStatusChange = async (id: string, status: string) => {
        await updateInquiry.mutateAsync({ id, status });
    };

    const handleDelete = async (id: string) => {
        await deleteInquiry.mutateAsync(id);
    };

    return (
        <div className="space-y-6">
            <div className="flex items-center justify-between">
                <div>
                    <h1 className="text-3xl font-bold text-primary">Demandes de service</h1>
                    <p className="text-muted-foreground mt-1">
                        Gérez les demandes de service des clients
                    </p>
                </div>
                <div className="flex items-center gap-2">
                    <Badge variant="outline" className="text-sm">
                        Total : {inquiries?.length || 0}
                    </Badge>
                    <Badge className="bg-blue-500 text-sm">
                        Nouvelles : {inquiries?.filter(i => i.status === "new").length || 0}
                    </Badge>
                </div>
            </div>

            <Card className="bg-card border-border">
                <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                        <MessageSquare className="h-5 w-5" />
                        Toutes les demandes de service
                    </CardTitle>
                    <CardDescription>Consultez et gérez les demandes de service des clients</CardDescription>
                </CardHeader>
                <CardContent>
                    {isLoading ? (
                        <div className="text-center py-12">
                            <div className="animate-spin h-8 w-8 border-4 border-primary border-t-transparent rounded-full mx-auto mb-4" />
                            <p className="text-muted-foreground">Chargement des demandes...</p>
                        </div>
                    ) : inquiries && inquiries.length > 0 ? (
                        <div className="overflow-x-auto">
                            <Table>
                                <TableHeader>
                                    <TableRow className="hover:bg-transparent border-border">
                                        <TableHead>Client</TableHead>
                                        <TableHead>Service</TableHead>
                                        <TableHead>Téléphone</TableHead>
                                        <TableHead>Note</TableHead>
                                        <TableHead>Date</TableHead>
                                        <TableHead>Statut</TableHead>
                                        <TableHead className="text-right">Actions</TableHead>
                                    </TableRow>
                                </TableHeader>
                                <TableBody>
                                    {inquiries.map((inquiry) => (
                                        <TableRow key={inquiry.id} className="hover:bg-muted border-border">
                                            <TableCell>
                                                <div className="flex items-center gap-3">
                                                    <div className="h-10 w-10 rounded-full bg-primary/10 flex items-center justify-center">
                                                        <User className="h-5 w-5 text-primary" />
                                                    </div>
                                                    <div>
                                                        <p className="font-medium">{inquiry.full_name}</p>
                                                    </div>
                                                </div>
                                            </TableCell>
                                            <TableCell>
                                                <span className="font-medium text-primary">
                                                    {inquiry.service_name}
                                                </span>
                                            </TableCell>
                                            <TableCell>
                                                <div className="flex items-center gap-2">
                                                    <Phone className="h-4 w-4 text-muted-foreground" />
                                                    <span>{inquiry.phone}</span>
                                                </div>
                                            </TableCell>
                                            <TableCell>
                                                {inquiry.note ? (
                                                    <div className="max-w-xs">
                                                        <p className="text-sm text-muted-foreground truncate">
                                                            {inquiry.note}
                                                        </p>
                                                    </div>
                                                ) : (
                                                    <span className="text-muted-foreground text-sm">-</span>
                                                )}
                                            </TableCell>
                                            <TableCell>
                                                <span className="text-sm text-muted-foreground">
                                                    {format(new Date(inquiry.created_at), "d MMM yyyy", { locale: fr })}
                                                </span>
                                            </TableCell>
                                            <TableCell>
                                                {canWrite ? (
                                                    <Select
                                                        value={inquiry.status}
                                                        onValueChange={(value) => handleStatusChange(inquiry.id, value)}
                                                    >
                                                        <SelectTrigger className="w-[130px]">
                                                            <SelectValue />
                                                        </SelectTrigger>
                                                        <SelectContent>
                                                            <SelectItem value="new">Nouveau</SelectItem>
                                                            <SelectItem value="contacted">Contacté</SelectItem>
                                                            <SelectItem value="resolved">Résolu</SelectItem>
                                                            <SelectItem value="closed">Fermé</SelectItem>
                                                        </SelectContent>
                                                    </Select>
                                                ) : (
                                                    getStatusBadge(inquiry.status)
                                                )}
                                            </TableCell>
                                            <TableCell className="text-right">
                                                {canWrite && (
                                                    <div className="flex items-center justify-end gap-2">
                                                        <AlertDialog>
                                                            <AlertDialogTrigger asChild>
                                                                <Button
                                                                    variant="ghost"
                                                                    size="sm"
                                                                    aria-label="Supprimer la demande"
                                                                >
                                                                    <Trash2 className="h-4 w-4 text-destructive" />
                                                                </Button>
                                                            </AlertDialogTrigger>
                                                            <AlertDialogContent className="bg-card">
                                                                <AlertDialogHeader>
                                                                    <AlertDialogTitle>Êtes-vous absolument sûr ?</AlertDialogTitle>
                                                                    <AlertDialogDescription>
                                                                        Cette action est irréversible. Cela supprimera définitivement cette demande de service.
                                                                    </AlertDialogDescription>
                                                                </AlertDialogHeader>
                                                                <AlertDialogFooter>
                                                                    <AlertDialogCancel className="bg-card text-muted-foreground">Annuler</AlertDialogCancel>
                                                                    <AlertDialogAction onClick={() => handleDelete(inquiry.id)} className="bg-destructive text-white hover:bg-destructive/90">
                                                                        Supprimer
                                                                    </AlertDialogAction>
                                                                </AlertDialogFooter>
                                                            </AlertDialogContent>
                                                        </AlertDialog>
                                                    </div>
                                                )}
                                            </TableCell>
                                        </TableRow>
                                    ))}
                                </TableBody>
                            </Table>
                        </div>
                    ) : (
                        <div className="text-center py-12">
                            <MessageSquare className="h-12 w-12 mx-auto text-muted-foreground/50 mb-4" />
                            <h3 className="text-lg font-semibold text-foreground/80 mb-2">Aucune demande pour le moment</h3>
                            <p className="text-muted-foreground">
                                Les demandes de service apparaîtront ici lorsque les clients les soumettront.
                            </p>
                        </div>
                    )}
                </CardContent>
            </Card>
        </div>
    );
}
